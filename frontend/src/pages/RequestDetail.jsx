import { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth, ROLE_LABEL } from "../AuthContext";
import { Chip, Banner, fmt, fmtFull, dur, stageLabel, stageActor, money } from "../components/ui";

const DOM_STEPS = [
  ["D1", "Raised"], ["D2", "Dispatch review"], ["D3", "Trucks booked"],
  ["D4", "Driver details"], ["D5", "Water test"], ["DONE", "Loaded / Dispatched"],
];
const INTL_STEPS = [
  ["I0", "Raised"], ["I1", "Lead-time check"], ["I1b", "Container booking"],
  ["I2", "Water test"], ["I3", "Exit tracking (24h)"], ["DONE", "Completed"],
];

function stepIndex(stage, isIntl) {
  if (stage === "INFO") return 0;
  const order = isIntl ? ["I0", "I1", "I1", "I2", "I3", "DONE"] : ["D1", "D2", "D3", "D4", "D5", "DONE"];
  const i = order.indexOf(stage);
  return i < 0 ? 0 : i;
}

export default function RequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [req, setReq] = useState(null);
  const [audit, setAudit] = useState([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("details");

  const load = useCallback(async () => {
    const [r, a] = await Promise.all([api.getRequest(id), api.audit(id)]);
    setReq(r);
    setAudit(a);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!req) return <p className="mut">Loading...</p>;

  const isIntl = req.type === "international";
  const steps = isIntl ? INTL_STEPS : DOM_STEPS;
  const curIdx = stepIndex(req.stage, isIntl);

  async function act(fn) {
    setErr(""); setBusy(true);
    try { await fn(); await load(); }
    catch (ex) { setErr(ex.message); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="hero" style={{ alignItems: "flex-start" }}>
        <div>
          <div className="lab">{isIntl ? "International dispatch" : "Domestic dispatch"}</div>
          <h2>{req.id}{req.do_no ? ` \u00b7 DO ${req.do_no}` : ""}</h2>
          <div className="me">{req.project_code}{req.project_name ? ` \u00b7 ${req.project_name}` : ""}</div>
        </div>
        <Chip cls={req.stage === "DONE" ? "ok" : ["I0", "IR", "DR", "INFO"].includes(req.stage) ? "bad" : "warn"}>
          {stageLabel(req.stage)}
        </Chip>
      </div>

      <div className="card">
        <div className="steps">
          {steps.map(([code, label], i) => (
            <div key={code + i} className={`step ${i < curIdx ? "done" : i === curIdx ? "cur" : ""}`}>
              <span>{i + 1}</span>
              <small>{label}</small>
            </div>
          ))}
        </div>
      </div>

      {req.stage === "INFO" && (
        <Banner cls="warn">More information has been requested from PMC.</Banner>
      )}

      <div className="tabs" style={{ marginBottom: 16 }}>
        <button className={tab === "details" ? "on" : ""} onClick={() => setTab("details")}>Details</button>
        <button className={tab === "expenses" ? "on" : ""} onClick={() => setTab("expenses")}>Expenses</button>
        <button className={tab === "tracking" ? "on" : ""} onClick={() => setTab("tracking")}>Tracking</button>
      </div>

      {tab === "details" && (
        <div className="grid g2">
          <div>
            <div className="card">
              <h3>Request Details</h3>
              <div className="kv">
                <div>Project</div><div>{req.project_code}</div>
                <div>DO number</div><div>{req.do_no || "-"}</div>
                <div>Freight</div><div><Chip cls={req.freight === "client" ? "warn" : "blue"}>{req.freight === "client" ? "Client" : "I.EVO"}</Chip></div>
                <div>Unloading</div><div><Chip cls={req.unloading === "client" ? "warn" : "blue"}>{req.unloading === "client" ? "Client" : "I.EVO"}</Chip></div>
                {isIntl ? (
                  <>
                    <div>Destination</div><div>{req.destination || "-"}</div>
                    <div>Container size</div><div>{req.container_size} ft</div>
                    <div>Weight</div><div>{req.weight || "-"} kg</div>
                    <div>Dispatch date</div><div>{fmtFull(req.dispatch_date)}</div>
                    <div>Lead-time flag</div><div>{req.flagged ? <Chip cls="bad">Flagged (&lt;72h)</Chip> : <Chip cls="ok">OK</Chip>}</div>
                  </>
                ) : (
                  <>
                    <div>Location</div><div>{req.location || "-"}</div>
                    <div>Vehicle size</div><div>{req.vehicle_size || "-"}</div>
                    <div>Approx weight</div><div>{req.approx_weight || "-"} kg</div>
                    <div>Trucks needed</div><div>{req.trucks_needed || "-"}</div>
                  </>
                )}
                <div>Special requests</div><div>{req.special_requests || "-"}</div>
                <div>Raised</div><div>{fmtFull(req.created_at)}</div>
                {req.closed_at && <><div>Closed</div><div>{fmtFull(req.closed_at)}</div></>}
              </div>
            </div>

            {isIntl ? (
              <ContainersCard req={req} user={user} busy={busy} act={act} />
            ) : (
              <TrucksCard req={req} user={user} busy={busy} act={act} />
            )}

            <div className="err">{err}</div>
          </div>

          <div className="rcol">
            <NextAction req={req} user={user} busy={busy} act={act} />

            <div className="card">
              <h3>Audit Trail</h3>
              <ul className="tl">
                {audit.slice().reverse().map((a) => (
                  <li key={a.id} className={a.actor_name === "System" ? "track" : ""}>
                    <time>{fmtFull(a.created_at)} &middot; {a.actor_name}</time>
                    {a.action}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {tab === "expenses" && <ExpensesTab reqId={req.id} user={user} />}
      {tab === "tracking" && <TrackingTab reqId={req.id} req={req} user={user} />}
    </>
  );
}

function NextAction({ req, user, busy, act }) {
  const role = user.role;
  const isIntl = req.type === "international";

  if (req.stage === "DONE") {
    return <div className="card nextact"><h3>Completed</h3><p>This request is closed.</p></div>;
  }

  if (req.stage === "INFO" && role === "pmc") {
    return <InfoReplyStep req={req} busy={busy} act={act} />;
  }
  if (!isIntl && req.stage === "D1" && role === "dispatch") {
    return <DispatchReview req={req} busy={busy} act={act} />;
  }
  if (!isIntl && req.stage === "D2" && role === "logistics") {
    return <BookTruck req={req} busy={busy} act={act} />;
  }
  if (!isIntl && req.stage === "D5" && role === "dispatch") {
    return <FacilityStep req={req} busy={busy} act={act} />;
  }
  if (isIntl && req.stage === "I0" && role === "approver") {
    return <ApproverStep req={req} busy={busy} act={act} />;
  }
  if (isIntl && req.stage === "I1" && role === "export") {
    return <ContainerBook req={req} busy={busy} act={act} />;
  }

  const actor = stageActor(req.stage);
  return (
    <div className="card nextact">
      <h3>Next Action</h3>
      <p>Waiting on <strong>{actor ? (ROLE_LABEL[actor] || actor) : "no one"}</strong>.</p>
      <p className="mut">Your role ({ROLE_LABEL[role] || role}) has no action here right now.</p>
      {req.stage !== "INFO" && ["dispatch", "logistics", "superadmin"].includes(role) && (
        <InfoNeededBtn req={req} busy={busy} act={act} />
      )}
    </div>
  );
}

function InfoNeededBtn({ req, busy, act }) {
  const [note, setNote] = useState("");
  const [show, setShow] = useState(false);
  if (!show) return <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setShow(true)}>Request more info</button>;
  return (
    <div style={{ marginTop: 8 }}>
      <label>What info is needed?</label>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      <div className="btns">
        <button className="btn sm pri" disabled={busy || !note} onClick={() => act(() => api.infoNeeded(req.id, note))}>Send to PMC</button>
        <button className="btn sm" onClick={() => setShow(false)}>Cancel</button>
      </div>
    </div>
  );
}

function InfoReplyStep({ req, busy, act }) {
  const [note, setNote] = useState("");
  return (
    <div className="card nextact">
      <h3>Provide Information</h3>
      <Banner cls="warn">The dispatch team needs more information to proceed.</Banner>
      <label>Your reply</label>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
      <div className="btns">
        <button className="btn pri" disabled={busy || !note} onClick={() => act(() => api.infoReply(req.id, note))}>Submit &amp; Resume</button>
      </div>
    </div>
  );
}

function DispatchReview({ req, busy, act }) {
  const [vehicleSize, setVehicleSize] = useState(req.vehicle_size || "Medium truck (14 ft)");
  const [trucksNeeded, setTrucksNeeded] = useState(req.trucks_needed || 1);
  const [note, setNote] = useState("");
  return (
    <div className="card nextact">
      <h3>Review Request (Dispatch)</h3>
      <p>Accept to send it to Logistics, or return it to PMC with a reason.</p>
      <label>Vehicle size</label>
      <select value={vehicleSize} onChange={(e) => setVehicleSize(e.target.value)}>
        <option>Medium truck (14 ft)</option>
        <option>Large truck (20 ft)</option>
        <option>Extra large (32 ft)</option>
      </select>
      <label>Trucks needed</label>
      <input type="number" min={1} value={trucksNeeded} onChange={(e) => setTrucksNeeded(e.target.value)} />
      <label>Note (if returning)</label>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="btns">
        <button className="btn ok" disabled={busy} onClick={() => act(() => api.dispatchDecision(req.id, { accept: true, vehicle_size: vehicleSize, trucks_needed: Number(trucksNeeded) }))}>Accept</button>
        <button className="btn bad" disabled={busy} onClick={() => act(() => api.dispatchDecision(req.id, { accept: false, note }))}>Return to PMC</button>
      </div>
    </div>
  );
}

function BookTruck({ req, busy, act }) {
  const [f, setF] = useState({ truck_no: "", transporter: "", condition: "Good", eta: "", dest: "", km: "", km_rate: "", owner: "ievo" });
  function set(k, v) { setF((x) => ({ ...x, [k]: v })); }
  return (
    <div className="card nextact">
      <h3>Book a Truck (Logistics)</h3>
      <div className="row2">
        <div><label>Truck number</label><input value={f.truck_no} onChange={(e) => set("truck_no", e.target.value)} placeholder="e.g. HR55 AK 1029" /></div>
        <div><label>Transporter</label><input value={f.transporter} onChange={(e) => set("transporter", e.target.value)} /></div>
      </div>
      <div className="row2">
        <div>
          <label>Condition</label>
          <select value={f.condition} onChange={(e) => set("condition", e.target.value)}>
            <option>Good</option><option>Average</option><option>Needs attention</option>
          </select>
        </div>
        <div><label>ETA at facility</label><input type="datetime-local" value={f.eta} onChange={(e) => set("eta", e.target.value)} /></div>
      </div>
      <div className="row2">
        <div><label>Destination</label><input value={f.dest} onChange={(e) => set("dest", e.target.value)} placeholder="e.g. Gurugram" /></div>
        <div>
          <label>Owner</label>
          <select value={f.owner} onChange={(e) => set("owner", e.target.value)}>
            <option value="ievo">I.EVO</option><option value="vendor">Vendor</option>
          </select>
        </div>
      </div>
      <div className="row2">
        <div><label>Est. KM</label><input type="number" value={f.km} onChange={(e) => set("km", e.target.value)} /></div>
        <div><label>KM Rate (Rs)</label><input type="number" value={f.km_rate} onChange={(e) => set("km_rate", e.target.value)} /></div>
      </div>
      <div className="btns">
        <button className="btn pri" disabled={busy || !f.truck_no} onClick={() => act(() => api.bookTruck(req.id, {
          ...f,
          eta: f.eta ? new Date(f.eta).getTime() : null,
          km: f.km ? Number(f.km) : null,
          km_rate: f.km_rate ? Number(f.km_rate) : null,
        }))}>Book Truck</button>
      </div>
    </div>
  );
}

function FacilityStep({ req, busy, act }) {
  return (
    <div className="card nextact">
      <h3>Final Loading (Dispatch)</h3>
      <p>Confirm loading on each truck below, then update facility status to close this request.</p>
      <div className="btns">
        <button className="btn pri" disabled={busy} onClick={() => act(() => api.facilityStatus(req.id))}>Update Facility Status &amp; Close</button>
      </div>
    </div>
  );
}

function ApproverStep({ req, busy, act }) {
  const [note, setNote] = useState("");
  return (
    <div className="card nextact">
      <h3>Approve Flagged Request (Ojas)</h3>
      <Banner cls="warn">This international request has less than 72 hours' notice.</Banner>
      <label>Note</label>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="btns">
        <button className="btn ok" disabled={busy} onClick={() => act(() => api.approverDecision(req.id, { approve: true, note }))}>Approve</button>
        <button className="btn bad" disabled={busy} onClick={() => act(() => api.approverDecision(req.id, { approve: false, note }))}>Reject</button>
      </div>
    </div>
  );
}

function ContainerBook({ req, busy, act }) {
  const [f, setF] = useState({ booking_no: "", container_no: "", size: req.container_size || "20", stuffing_location: "", shipping_line: "", vehicle: "" });
  function set(k, v) { setF((x) => ({ ...x, [k]: v })); }
  return (
    <div className="card nextact">
      <h3>Book Container (Dinesh)</h3>
      <div className="row2">
        <div><label>Booking no.</label><input value={f.booking_no} onChange={(e) => set("booking_no", e.target.value)} /></div>
        <div><label>Container no.</label><input value={f.container_no} onChange={(e) => set("container_no", e.target.value)} /></div>
      </div>
      <div className="row2">
        <div><label>Size</label><select value={f.size} onChange={(e) => set("size", e.target.value)}><option value="20">20 ft</option><option value="40">40 ft</option></select></div>
        <div><label>Shipping line</label><input value={f.shipping_line} onChange={(e) => set("shipping_line", e.target.value)} /></div>
      </div>
      <label>Stuffing location</label>
      <input value={f.stuffing_location} onChange={(e) => set("stuffing_location", e.target.value)} />
      <label>Vehicle</label>
      <input value={f.vehicle} onChange={(e) => set("vehicle", e.target.value)} />
      <div className="btns">
        <button className="btn pri" disabled={busy || !f.container_no} onClick={() => act(() => api.bookContainer(req.id, f))}>Book Container</button>
      </div>
    </div>
  );
}

function TrucksCard({ req, user, busy, act }) {
  return (
    <div className="card">
      <h3>Trucks</h3>
      {req.trucks.length === 0 ? <p className="mut">No trucks booked yet.</p> : (
        <div className="tcs">
          {req.trucks.map((t) => <TruckCard key={t.id} req={req} t={t} user={user} busy={busy} act={act} />)}
        </div>
      )}
    </div>
  );
}

function TruckCard({ req, t, user, busy, act }) {
  const role = user.role;
  const [d, setD] = useState({ truck_no: t.truck_no || "", condition: t.condition || "", eta: t.eta ? toLocal(t.eta) : "", driver_name: t.driver_name || "", driver_phone: t.driver_phone || "", location: t.location || "" });
  function set(k, v) { setD((x) => ({ ...x, [k]: v })); }
  const needsDriver = req.stage === "D3" && !t.driver_name;

  return (
    <div className={`tc ${needsDriver ? "on" : ""}`}>
      <div className="tch">
        <b>{t.truck_no || "Truck pending"}</b>
        <Chip cls={t.status === "dispatched" ? "ok" : t.status === "rejected" ? "bad" : "blue"}>{t.status}</Chip>
      </div>
      <div className="tkv">
        <span>Transporter</span><span>{t.transporter || "-"}</span>
        <span>Condition</span><span>{t.condition || "-"}</span>
        <span>ETA</span><span>{fmt(t.eta)}</span>
        <span>Driver</span><span>{t.driver_name || "-"}</span>
        <span>Phone</span><span>{t.driver_phone ? <a className="tel" href={`tel:${t.driver_phone}`}>{t.driver_phone}</a> : "-"}</span>
        <span>Water test</span><span><Chip cls={t.water_test === "passed" ? "ok" : t.water_test === "failed" ? "bad" : "warn"}>{t.water_test}</Chip></span>
        {t.dest && <><span>Destination</span><span>{t.dest}</span></>}
        {t.km != null && <><span>Est. KM</span><span>{t.km}</span></>}
        {t.km_rate != null && <><span>KM Rate</span><span>{money(t.km_rate)}/km</span></>}
        {t.km_done != null && <><span>KM Done</span><span>{t.km_done}</span></>}
        {t.factory_in && <><span>Gate In</span><span>{fmt(t.factory_in)}</span></>}
        {t.factory_out && <><span>Gate Out</span><span>{fmt(t.factory_out)}</span></>}
        {t.dispatched_at && <><span>Dispatched</span><span>{fmt(t.dispatched_at)}</span></>}
        {t.delivered_at && <><span>Delivered</span><span>{fmt(t.delivered_at)}</span></>}
        {t.docs && t.docs.inv_no && <><span>Invoice</span><span>{t.docs.inv_no}</span></>}
      </div>

      {req.stage === "D3" && role === "coordinator" && (
        <div className="tcu">
          <label>Truck number</label><input value={d.truck_no} onChange={(e) => set("truck_no", e.target.value)} />
          <label>Driver name</label><input value={d.driver_name} onChange={(e) => set("driver_name", e.target.value)} />
          <label>Driver phone</label><input value={d.driver_phone} onChange={(e) => set("driver_phone", e.target.value)} />
          <label>ETA</label><input type="datetime-local" value={d.eta} onChange={(e) => set("eta", e.target.value)} />
          <div className="qb">
            <button className="btn sm pri" disabled={busy} onClick={() => act(() => api.updateDriver(req.id, t.id, {
              ...d, eta: d.eta ? new Date(d.eta).getTime() : null,
            }))}>Save Driver Details</button>
          </div>
        </div>
      )}

      {req.stage === "D4" && role === "quality" && t.water_test === "pending" && (
        <div className="qb">
          <button className="btn sm qok" disabled={busy} onClick={() => act(() => api.truckWaterTest(req.id, t.id, true))}>Pass</button>
          <button className="btn sm qd" disabled={busy} onClick={() => act(() => api.truckWaterTest(req.id, t.id, false))}>Fail</button>
        </div>
      )}

      {req.stage === "D5" && role === "dispatch" && t.water_test === "passed" && !t.loaded && (
        <div className="qb">
          <button className="btn sm pri" disabled={busy} onClick={() => act(() => api.confirmLoad(req.id, t.id))}>Confirm Loaded &amp; Dispatched</button>
        </div>
      )}

      {role === "security" && (
        <div className="qb">
          {!t.factory_in && <button className="btn sm pri" disabled={busy} onClick={() => act(() => api.truckGateIn(req.id, t.id))}>Gate In</button>}
          {t.factory_in && !t.factory_out && <button className="btn sm" disabled={busy} onClick={() => act(() => api.truckGateOut(req.id, t.id))}>Gate Out</button>}
        </div>
      )}
    </div>
  );
}

function ContainersCard({ req, user, busy, act }) {
  const role = user.role;
  return (
    <div className="card">
      <h3>Containers</h3>
      {req.containers.length === 0 ? <p className="mut">No containers booked yet.</p> : (
        <div className="tcs">
          {req.containers.map((c) => (
            <div key={c.id} className="tc">
              <div className="tch">
                <b>{c.container_no}</b>
                <Chip cls={c.status === "Exited" ? "ok" : c.status === "Needs repair" ? "bad" : "blue"}>{c.status}</Chip>
              </div>
              <div className="tkv">
                <span>Booking</span><span>{c.booking_no}</span>
                <span>Size</span><span>{c.size} ft</span>
                <span>Line</span><span>{c.shipping_line || "-"}</span>
                <span>Stuffing</span><span>{c.stuffing_location || "-"}</span>
                <span>Water test</span><span><Chip cls={c.water_test === "passed" ? "ok" : c.water_test === "failed" ? "bad" : "warn"}>{c.water_test}</Chip></span>
                {c.deadline && <><span>Exit deadline</span><span>{fmt(c.deadline)}</span></>}
              </div>
              {role === "export" && (
                <div className="tcu">
                  {c.water_test === "pending" && (
                    <div className="qb">
                      <button className="btn sm qok" disabled={busy} onClick={() => act(() => api.containerWaterTest(req.id, c.id, true))}>Water Test Pass</button>
                      <button className="btn sm qd" disabled={busy} onClick={() => act(() => api.containerWaterTest(req.id, c.id, false))}>Water Test Fail</button>
                    </div>
                  )}
                  {c.water_test === "passed" && c.status === "Booked" && (
                    <div className="qb">
                      <button className="btn sm pri" disabled={busy} onClick={() => act(() => api.containerStatus(req.id, c.id, "Accepted"))}>Mark Accepted</button>
                      <button className="btn sm" disabled={busy} onClick={() => act(() => api.containerStatus(req.id, c.id, "Needs repair"))}>Needs Repair</button>
                    </div>
                  )}
                  {c.status === "Accepted" && (
                    <div className="qb">
                      <button className="btn sm pri" disabled={busy} onClick={() => act(() => api.containerExit(req.id, c.id))}>Mark Exited</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ExpensesTab({ reqId, user }) {
  const [expenses, setExpenses] = useState([]);
  const [form, setForm] = useState({ kind: "freight", amount: "", note: "", owner: "ievo" });
  const [busy, setBusy] = useState(false);

  async function load() { setExpenses(await api.listExpenses(reqId)); }
  useEffect(() => { load(); }, [reqId]);

  async function add(e) {
    e.preventDefault();
    if (!form.amount) return;
    setBusy(true);
    try {
      await api.addExpense(reqId, { kind: form.kind, amount: Number(form.amount), note: form.note, owner: form.owner });
      setForm({ kind: "freight", amount: "", note: "", owner: "ievo" });
      await load();
    } finally { setBusy(false); }
  }

  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="card">
      <h3>Expenses <small style={{ fontWeight: 400 }}>Total: {money(total)}</small></h3>
      {expenses.length === 0 ? <p className="mut">No expenses recorded.</p> : (
        <div className="wrap">
          <table className="tl2">
            <thead><tr><th>Type</th><th>Amount</th><th>Owner</th><th>Note</th><th>Date</th></tr></thead>
            <tbody>
              {expenses.map((ex) => (
                <tr key={ex.id}>
                  <td>{ex.kind}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{money(ex.amount)}</td>
                  <td><Chip cls={ex.owner === "client" ? "warn" : "blue"}>{ex.owner}</Chip></td>
                  <td>{ex.note || "-"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{fmt(ex.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {["finance", "dispatch", "logistics", "superadmin"].includes(user.role) && (
        <form onSubmit={add} style={{ marginTop: 16 }}>
          <div className="row2">
            <div>
              <label>Type</label>
              <select value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}>
                <option value="freight">Freight</option>
                <option value="loading">Loading</option>
                <option value="unloading">Unloading</option>
                <option value="detention">Detention</option>
                <option value="toll">Toll</option>
                <option value="misc">Misc</option>
              </select>
            </div>
            <div>
              <label>Amount (Rs)</label>
              <input type="number" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
            </div>
          </div>
          <div className="row2">
            <div>
              <label>Owner</label>
              <select value={form.owner} onChange={(e) => setForm((f) => ({ ...f, owner: e.target.value }))}>
                <option value="ievo">I.EVO</option><option value="client">Client</option>
              </select>
            </div>
            <div>
              <label>Note</label>
              <input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
            </div>
          </div>
          <div className="btns">
            <button className="btn sm pri" type="submit" disabled={busy}>Add Expense</button>
          </div>
        </form>
      )}
    </div>
  );
}

function TrackingTab({ reqId, req, user }) {
  const [entries, setEntries] = useState([]);
  const [form, setForm] = useState({ truck_no: "", status: "", location: "", note: "" });
  const [busy, setBusy] = useState(false);

  async function load() { setEntries(await api.listTrack(reqId)); }
  useEffect(() => { load(); }, [reqId]);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.addTrack(reqId, form);
      setForm({ truck_no: "", status: "", location: "", note: "" });
      await load();
    } finally { setBusy(false); }
  }

  return (
    <div className="card">
      <h3>Tracking Updates</h3>
      {entries.length === 0 ? <p className="mut">No tracking updates yet.</p> : (
        <ul className="tl">
          {entries.map((t) => (
            <li key={t.id}>
              <time>{fmtFull(t.created_at)} &middot; {t.actor_name}</time>
              {t.truck_no && <strong>{t.truck_no}: </strong>}
              {t.status && <Chip cls="blue">{t.status}</Chip>}
              {t.location && <span> at {t.location}</span>}
              {t.note && <span> &mdash; {t.note}</span>}
            </li>
          ))}
        </ul>
      )}
      {["dispatch", "logistics", "coordinator", "superadmin"].includes(user.role) && (
        <form onSubmit={add} style={{ marginTop: 16 }}>
          <div className="row2">
            <div><label>Truck no.</label><input value={form.truck_no} onChange={(e) => setForm((f) => ({ ...f, truck_no: e.target.value }))} /></div>
            <div>
              <label>Status</label>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                <option value="">Select...</option>
                <option>en route</option>
                <option>at facility</option>
                <option>loading</option>
                <option>dispatched</option>
                <option>in transit</option>
                <option>reached</option>
                <option>unloading</option>
                <option>delivered</option>
              </select>
            </div>
          </div>
          <div className="row2">
            <div><label>Location</label><input value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} /></div>
            <div><label>Note</label><input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} /></div>
          </div>
          <div className="btns">
            <button className="btn sm pri" type="submit" disabled={busy}>Add Update</button>
          </div>
        </form>
      )}
    </div>
  );
}

function toLocal(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
