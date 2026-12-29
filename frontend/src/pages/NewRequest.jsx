import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Banner } from "../components/ui";

export default function NewRequest() {
  const nav = useNavigate();
  const [type, setType] = useState("domestic");
  const [form, setForm] = useState({
    project_code: "", project_name: "", location: "", special_requests: "",
    vehicle_size: "", approx_weight: "", do_no: "", freight: "ievo", unloading: "ievo",
    destination: "", weight: "", container_size: "", dispatch_date: "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  function set(k, v) { setForm((f) => ({ ...f, [k]: v })); }

  async function submit(e) {
    e.preventDefault();
    setErr("");
    if (!form.project_code) return setErr("Project code is mandatory.");
    if (type === "domestic" && !form.location) return setErr("Location is mandatory for a domestic request.");
    if (type === "international") {
      if (!form.dispatch_date) return setErr("Dispatch date is mandatory for an international request (I-1).");
      if (!["20", "40"].includes(form.container_size)) return setErr("Choose a container size: 20 or 40 ft (I-2).");
    }
    setBusy(true);
    try {
      const body = {
        type,
        project_code: form.project_code,
        project_name: form.project_name || null,
        location: type === "domestic" ? form.location : null,
        destination: type === "international" ? form.destination : null,
        special_requests: form.special_requests || null,
        vehicle_size: form.vehicle_size || null,
        approx_weight: form.approx_weight ? Number(form.approx_weight) : null,
        weight: form.weight ? Number(form.weight) : null,
        container_size: type === "international" ? form.container_size : null,
        dispatch_date: form.dispatch_date ? new Date(form.dispatch_date).getTime() : null,
        do_no: form.do_no || null,
        freight: form.freight,
        unloading: form.unloading,
      };
      const req = await api.createRequest(body);
      nav(`/requests/${req.id}`);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  }

  const leadHours = form.dispatch_date ? (new Date(form.dispatch_date).getTime() - Date.now()) / 3600000 : null;

  return (
    <>
      <h2>Raise a Dispatch Request</h2>
      <div className="card">
        <div className="tabs">
          <button className={type === "domestic" ? "on" : ""} onClick={() => setType("domestic")}>Domestic (truck)</button>
          <button className={type === "international" ? "on" : ""} onClick={() => setType("international")}>International (container)</button>
        </div>

        <form onSubmit={submit}>
          <div className="row2">
            <div>
              <label htmlFor="pc">Project code *</label>
              <input id="pc" value={form.project_code} onChange={(e) => set("project_code", e.target.value)} placeholder="e.g. PC2526_1402" />
            </div>
            <div>
              <label htmlFor="pn">Project name</label>
              <input id="pn" value={form.project_name} onChange={(e) => set("project_name", e.target.value)} placeholder="e.g. Hotel Aurelia" />
            </div>
          </div>

          <div className="row2">
            <div>
              <label htmlFor="dno">DO number</label>
              <input id="dno" value={form.do_no} onChange={(e) => set("do_no", e.target.value)} placeholder="e.g. DO-001" />
            </div>
            <div>
              <label htmlFor="fr">Freight responsibility</label>
              <select id="fr" value={form.freight} onChange={(e) => set("freight", e.target.value)}>
                <option value="ievo">I.EVO</option>
                <option value="client">Client</option>
              </select>
            </div>
          </div>

          {type === "domestic" ? (
            <>
              <div className="row2">
                <div>
                  <label htmlFor="loc">Location *</label>
                  <input id="loc" value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="e.g. Gurugram" />
                </div>
                <div>
                  <label htmlFor="vs">Vehicle size</label>
                  <select id="vs" value={form.vehicle_size} onChange={(e) => set("vehicle_size", e.target.value)}>
                    <option value="">Select...</option>
                    <option>Medium truck (14 ft)</option>
                    <option>Large truck (20 ft)</option>
                    <option>Extra large (32 ft)</option>
                  </select>
                </div>
              </div>
              <div className="row2">
                <div>
                  <label htmlFor="aw">Approx. weight (kg)</label>
                  <input id="aw" type="number" value={form.approx_weight} onChange={(e) => set("approx_weight", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="ul">Unloading responsibility</label>
                  <select id="ul" value={form.unloading} onChange={(e) => set("unloading", e.target.value)}>
                    <option value="ievo">I.EVO</option>
                    <option value="client">Client</option>
                  </select>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="row2">
                <div>
                  <label htmlFor="dest">Destination / port</label>
                  <input id="dest" value={form.destination} onChange={(e) => set("destination", e.target.value)} placeholder="e.g. Dubai (Jebel Ali)" />
                </div>
                <div>
                  <label htmlFor="cs">Container size * <small>(20 or 40 ft only, I-2)</small></label>
                  <select id="cs" value={form.container_size} onChange={(e) => set("container_size", e.target.value)}>
                    <option value="">Select...</option>
                    <option value="20">20 ft</option>
                    <option value="40">40 ft</option>
                  </select>
                </div>
              </div>
              <div className="row2">
                <div>
                  <label htmlFor="wt">Weight (kg)</label>
                  <input id="wt" type="number" value={form.weight} onChange={(e) => set("weight", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="dd">Dispatch date *</label>
                  <input id="dd" type="datetime-local" value={form.dispatch_date} onChange={(e) => set("dispatch_date", e.target.value)} />
                </div>
              </div>
              {leadHours != null && (
                <Banner cls={leadHours < 72 ? "warn" : "ok"}>
                  {leadHours < 72
                    ? `Only ${leadHours.toFixed(1)}h notice \u2014 less than the required 72h (I-3). This request will be flagged for Ojas's approval.`
                    : `${leadHours.toFixed(1)}h notice \u2014 meets the 72h requirement.`}
                </Banner>
              )}
            </>
          )}

          <label htmlFor="sr">Special requests</label>
          <textarea id="sr" value={form.special_requests} onChange={(e) => set("special_requests", e.target.value)} />

          <div className="err">{err}</div>
          <div className="btns">
            <button className="btn pri" type="submit" disabled={busy}>{busy ? "Raising..." : "Raise Request"}</button>
          </div>
        </form>
      </div>
    </>
  );
}
