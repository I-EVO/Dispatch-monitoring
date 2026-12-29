import time
from sqlalchemy import (
    Column, Integer, String, Boolean, BigInteger, Numeric, Text, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from .database import Base


def now_ms() -> int:
    """Server time only (G-1 / NFR time integrity). Never accept a client timestamp."""
    return int(time.time() * 1000)


class User(Base):
    __tablename__ = "users"
    id = Column(String(40), primary_key=True)
    name = Column(String(120), nullable=False)
    email = Column(String(160), nullable=False)
    role = Column(String(20), nullable=False)
    password_hash = Column(String(200), nullable=False)
    active = Column(Boolean, nullable=False, default=True)
    cc_default = Column(Boolean, nullable=False, default=False)
    created_at = Column(BigInteger, nullable=False, default=now_ms)


class Project(Base):
    __tablename__ = "projects"
    code = Column(String(40), primary_key=True)
    name = Column(String(160), nullable=False)
    client = Column(String(160))
    lots = Column(Integer, default=1)
    totals = Column(JSON, default=dict)
    created_at = Column(BigInteger, nullable=False, default=now_ms)
    created_by = Column(String(40), ForeignKey("users.id"))


class DispatchRequest(Base):
    __tablename__ = "dispatch_requests"
    id = Column(String(20), primary_key=True)
    type = Column(String(15), nullable=False)  # domestic | international
    project_code = Column(String(40), nullable=False)
    project_name = Column(String(160))
    location = Column(String(160))
    destination = Column(String(160))
    special_requests = Column(Text)
    requester_id = Column(String(40), ForeignKey("users.id"), nullable=False)
    stage = Column(String(10), nullable=False)

    # domestic fields
    vehicle_size = Column(String(60))
    approx_weight = Column(Numeric)
    trucks_needed = Column(Integer)

    # international fields
    weight = Column(Numeric)
    container_size = Column(String(5))
    dispatch_date = Column(BigInteger)
    flagged = Column(Boolean, nullable=False, default=False)
    approver_note = Column(Text)

    # new fields from prototype
    lot = Column(Integer, default=1)
    do_no = Column(String(40))
    do_lines = Column(JSON, default=list)
    vehicles_plan = Column(JSON, default=list)
    freight = Column(String(10), default="ievo")   # ievo | client
    unloading = Column(String(10), default="ievo")  # ievo | client
    attempts = Column(Integer, default=0)
    cont_needed = Column(Integer)
    stuffing = Column(String(160))
    booking_loc = Column(String(160))
    sent = Column(Boolean, default=False)
    short = Column(Text)
    delay_note = Column(Text)

    created_at = Column(BigInteger, nullable=False, default=now_ms)
    closed_at = Column(BigInteger)

    trucks = relationship("Truck", backref="request", order_by="Truck.id")
    containers = relationship("Container", backref="request", order_by="Container.id")
    logs = relationship("AuditLog", backref="request", order_by="AuditLog.id")
    expenses = relationship("Expense", backref="request", order_by="Expense.id")
    track_entries = relationship("TrackEntry", backref="request", order_by="TrackEntry.id")


class Truck(Base):
    __tablename__ = "trucks"
    id = Column(Integer, primary_key=True, autoincrement=True)
    request_id = Column(String(20), ForeignKey("dispatch_requests.id"), nullable=False)
    truck_no = Column(String(30))
    transporter = Column(String(120))
    condition = Column(String(30))
    eta = Column(BigInteger)
    driver_name = Column(String(120))
    driver_phone = Column(String(20))
    water_test = Column(String(10), nullable=False, default="pending")
    status = Column(String(20), nullable=False, default="booked")
    location = Column(String(160))
    loaded = Column(Boolean, nullable=False, default=False)
    factory_in = Column(BigInteger)
    factory_out = Column(BigInteger)

    # new fields from prototype
    vehicle_size = Column(String(60))
    plan = Column(JSON, default=list)
    items = Column(JSON, default=list)
    ack = Column(Boolean, default=False)
    km = Column(Numeric)
    dest_eta = Column(BigInteger)
    km_done = Column(Numeric)
    km_done_at = Column(BigInteger)
    loaded_at = Column(BigInteger)
    dispatched_at = Column(BigInteger)
    delivered_at = Column(BigInteger)
    reached_at = Column(BigInteger)
    unload_at = Column(BigInteger)
    dest = Column(String(160))
    owner = Column(String(10), default="ievo")  # ievo | vendor
    km_rate = Column(Numeric)
    docs = Column(JSON, default=dict)
    out_note = Column(Text)
    wt_cert = Column(String(10))
    vendor_id = Column(Integer, ForeignKey("vendors.id", use_alter=True))

    created_at = Column(BigInteger, nullable=False, default=now_ms)
    updated_at = Column(BigInteger, nullable=False, default=now_ms)


class Container(Base):
    __tablename__ = "containers"
    id = Column(Integer, primary_key=True, autoincrement=True)
    request_id = Column(String(20), ForeignKey("dispatch_requests.id"), nullable=False)
    booking_no = Column(String(40))
    container_no = Column(String(40))
    size = Column(String(5))
    stuffing_location = Column(String(160))
    shipping_line = Column(String(80))
    vehicle = Column(String(30))
    water_test = Column(String(10), nullable=False, default="pending")
    status = Column(String(15), nullable=False, default="Booked")
    factory_in = Column(BigInteger)
    accepted_at = Column(BigInteger)
    deadline = Column(BigInteger)
    exited_at = Column(BigInteger)
    exit_late = Column(Boolean, nullable=False, default=False)
    alert_sent = Column(Boolean, nullable=False, default=False)

    # new fields from prototype
    booking_loc = Column(String(160))
    booked_at = Column(BigInteger)
    pickup_at = Column(BigInteger)
    pickup_return_by = Column(BigInteger)
    pickup_days = Column(Integer)
    port_returned_at = Column(BigInteger)
    ret_alert = Column(Boolean, default=False)

    created_at = Column(BigInteger, nullable=False, default=now_ms)
    updated_at = Column(BigInteger, nullable=False, default=now_ms)


class Expense(Base):
    __tablename__ = "expenses"
    id = Column(Integer, primary_key=True, autoincrement=True)
    request_id = Column(String(20), ForeignKey("dispatch_requests.id"), nullable=False)
    project_code = Column(String(40))
    kind = Column(String(40))       # freight, loading, unloading, misc, etc.
    ref = Column(String(40))        # truck_id or container_id reference
    expense_type = Column(String(20))  # truck | container | request
    owner = Column(String(10), default="ievo")  # ievo | client
    amount = Column(Numeric, nullable=False, default=0)
    note = Column(Text)
    actor_id = Column(String(40), ForeignKey("users.id"))
    created_at = Column(BigInteger, nullable=False, default=now_ms)


class TrackEntry(Base):
    __tablename__ = "track_entries"
    id = Column(Integer, primary_key=True, autoincrement=True)
    request_id = Column(String(20), ForeignKey("dispatch_requests.id"), nullable=False)
    truck_id = Column(Integer)
    truck_no = Column(String(30))
    status = Column(String(40))
    location = Column(String(160))
    note = Column(Text)
    actor_id = Column(String(40), ForeignKey("users.id"))
    actor_name = Column(String(120))
    created_at = Column(BigInteger, nullable=False, default=now_ms)


class Vendor(Base):
    __tablename__ = "vendors"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(160), nullable=False)
    contact = Column(String(160))
    phone = Column(String(20))
    email = Column(String(160))
    region = Column(String(80))
    vehicle_types = Column(JSON, default=list)
    rating = Column(Numeric, default=0)
    active = Column(Boolean, default=True)
    created_at = Column(BigInteger, nullable=False, default=now_ms)


class Vehicle(Base):
    __tablename__ = "vehicles"
    id = Column(Integer, primary_key=True, autoincrement=True)
    number = Column(String(30), nullable=False)
    vehicle_size = Column(String(60))
    driver_name = Column(String(120))
    driver_phone = Column(String(20))
    km_rate = Column(Numeric)
    active = Column(Boolean, default=True)
    created_at = Column(BigInteger, nullable=False, default=now_ms)


class AuditLog(Base):
    __tablename__ = "audit_log"
    id = Column(Integer, primary_key=True, autoincrement=True)
    request_id = Column(String(20), ForeignKey("dispatch_requests.id"), nullable=False)
    actor_id = Column(String(40), ForeignKey("users.id"))
    actor_name = Column(String(120), nullable=False)
    action = Column(String(200), nullable=False)
    field = Column(String(60))
    old_value = Column(Text)
    new_value = Column(Text)
    created_at = Column(BigInteger, nullable=False, default=now_ms)


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, autoincrement=True)
    request_id = Column(String(20), ForeignKey("dispatch_requests.id"))
    to_emails = Column(Text, nullable=False)
    cc_emails = Column(Text, nullable=False)
    subject = Column(String(250), nullable=False)
    body = Column(Text, nullable=False)
    kind = Column(String(20), nullable=False, default="info")
    sent_ok = Column(Boolean, nullable=False, default=True)
    created_at = Column(BigInteger, nullable=False, default=now_ms)
