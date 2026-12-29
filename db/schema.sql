-- I.EVO Dispatch & Logistics Platform — SQL schema
-- Works on SQLite (dev, as shipped) and Postgres/MySQL with minor type tweaks.
-- All timestamps are server-generated (UTC epoch ms) — never client supplied. See app/models.py.

CREATE TABLE users (
  id            VARCHAR(40)  PRIMARY KEY,         -- e.g. 'pmc', 'dispatch', 'dinesh'
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(160) NOT NULL,
  role          VARCHAR(20)  NOT NULL,             -- superadmin, pmc, dispatch, logistics, coordinator,
                                                     -- quality, export, approver, cfo, viewer, finance, security
  password_hash VARCHAR(200) NOT NULL,
  active        BOOLEAN      NOT NULL DEFAULT 1,
  cc_default    BOOLEAN      NOT NULL DEFAULT 0,    -- copied on every request/notification (Ravi Taparia, Ujjwal)
  created_at    BIGINT       NOT NULL
);

CREATE TABLE dispatch_requests (
  id              VARCHAR(20)  PRIMARY KEY,         -- DOM-0001 / INT-0001
  type            VARCHAR(15)  NOT NULL,             -- domestic | international
  project_code    VARCHAR(40)  NOT NULL,
  project_name    VARCHAR(160),
  location        VARCHAR(160),                      -- domestic destination
  destination      VARCHAR(160),                      -- international destination/port
  special_requests TEXT,
  requester_id    VARCHAR(40)  NOT NULL REFERENCES users(id),
  stage           VARCHAR(10)  NOT NULL,             -- D1,D2,D3,D4,D5,DR,I0,I1,I2,I3,IR,DONE
  -- domestic extras
  vehicle_size    VARCHAR(60),
  approx_weight   NUMERIC,
  trucks_needed   INTEGER,
  -- international extras
  weight          NUMERIC,
  container_size  VARCHAR(5),                        -- '20' | '40'
  dispatch_date   BIGINT,                             -- mandatory for international
  flagged         BOOLEAN      NOT NULL DEFAULT 0,     -- <72h lead-time flag
  approver_note   TEXT,
  created_at      BIGINT       NOT NULL,
  closed_at       BIGINT
);

CREATE TABLE trucks (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id     VARCHAR(20) NOT NULL REFERENCES dispatch_requests(id),
  truck_no       VARCHAR(30),
  transporter    VARCHAR(120),
  condition      VARCHAR(30),
  eta            BIGINT,
  driver_name    VARCHAR(120),
  driver_phone   VARCHAR(20),
  water_test     VARCHAR(10)  NOT NULL DEFAULT 'pending',  -- pending | passed | failed | na
  status         VARCHAR(12)  NOT NULL DEFAULT 'booked',   -- booked | dispatched | delivered | rejected
  location       VARCHAR(160),
  loaded         BOOLEAN      NOT NULL DEFAULT 0,
  factory_in     BIGINT,
  factory_out    BIGINT,
  created_at     BIGINT       NOT NULL,
  updated_at     BIGINT       NOT NULL
);

CREATE TABLE containers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id       VARCHAR(20) NOT NULL REFERENCES dispatch_requests(id),
  booking_no       VARCHAR(40),
  container_no     VARCHAR(40),
  size             VARCHAR(5),
  stuffing_location VARCHAR(160),
  shipping_line    VARCHAR(80),
  vehicle          VARCHAR(30),
  water_test       VARCHAR(10) NOT NULL DEFAULT 'pending',
  status           VARCHAR(15) NOT NULL DEFAULT 'Booked',   -- Booked | Accepted | Needs repair | Returned | Exited
  factory_in       BIGINT,
  accepted_at      BIGINT,
  deadline         BIGINT,                                   -- factory_in/accepted_at + 24h TAT
  exited_at        BIGINT,
  exit_late        BOOLEAN NOT NULL DEFAULT 0,
  alert_sent       BOOLEAN NOT NULL DEFAULT 0,
  created_at       BIGINT  NOT NULL,
  updated_at       BIGINT  NOT NULL
);

-- G-2 Immutable audit log: every create/update/status change. Never updated or deleted by the app.
CREATE TABLE audit_log (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id   VARCHAR(20) NOT NULL REFERENCES dispatch_requests(id),
  actor_id     VARCHAR(40) REFERENCES users(id),
  actor_name   VARCHAR(120) NOT NULL,
  action       VARCHAR(200) NOT NULL,                -- human-readable action text
  field        VARCHAR(60),
  old_value    TEXT,
  new_value    TEXT,
  created_at   BIGINT NOT NULL
);

-- G-3 Email at each stage: one row per notification sent (simulated inbox + real SMTP relay).
CREATE TABLE notifications (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id   VARCHAR(20) REFERENCES dispatch_requests(id),
  to_emails    TEXT NOT NULL,     -- JSON array
  cc_emails    TEXT NOT NULL,     -- JSON array
  subject      VARCHAR(250) NOT NULL,
  body         TEXT NOT NULL,
  kind         VARCHAR(20) NOT NULL DEFAULT 'info',   -- info | alert | digest
  sent_ok      BOOLEAN NOT NULL DEFAULT 1,
  created_at   BIGINT NOT NULL
);

CREATE INDEX idx_requests_type_stage ON dispatch_requests(type, stage);
CREATE INDEX idx_trucks_request ON trucks(request_id);
CREATE INDEX idx_containers_request ON containers(request_id);
CREATE INDEX idx_audit_request ON audit_log(request_id);
CREATE INDEX idx_notifications_request ON notifications(request_id);
