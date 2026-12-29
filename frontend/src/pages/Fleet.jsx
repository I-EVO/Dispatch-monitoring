import { useEffect, useState } from "react";
import { api } from "../api";
import { Chip, money } from "../components/ui";

export default function Fleet() {
  const [vehicles, setVehicles] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ number: "", vehicle_size: "", driver_name: "", driver_phone: "", km_rate: "" });
  const [busy, setBusy] = useState(false);

  async function load() { setVehicles(await api.listFleet()); }
  useEffect(() => { load(); }, []);

  async function add(e) {
    e.preventDefault();
    if (!form.number) return;
    setBusy(true);
    try {
      await api.addVehicle({ ...form, km_rate: form.km_rate ? Number(form.km_rate) : null });
      setForm({ number: "", vehicle_size: "", driver_name: "", driver_phone: "", km_rate: "" });
      setShowAdd(false);
      await load();
    } finally { setBusy(false); }
  }

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>I.EVO Fleet</h2>
        <button className="btn pri" onClick={() => setShowAdd(!showAdd)}>+ Add Vehicle</button>
      </div>

      {showAdd && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3>New Vehicle</h3>
          <form onSubmit={add}>
            <div className="row2">
              <div><label>Number *</label><input value={form.number} onChange={(e) => setForm(f => ({ ...f, number: e.target.value }))} placeholder="e.g. RJ27 GB 1234" /></div>
              <div>
                <label>Size</label>
                <select value={form.vehicle_size} onChange={(e) => setForm(f => ({ ...f, vehicle_size: e.target.value }))}>
                  <option value="">Select...</option>
                  <option>Medium truck (14 ft)</option>
                  <option>Large truck (20 ft)</option>
                  <option>Extra large (32 ft)</option>
                </select>
              </div>
            </div>
            <div className="row2">
              <div><label>Driver name</label><input value={form.driver_name} onChange={(e) => setForm(f => ({ ...f, driver_name: e.target.value }))} /></div>
              <div><label>Driver phone</label><input value={form.driver_phone} onChange={(e) => setForm(f => ({ ...f, driver_phone: e.target.value }))} /></div>
            </div>
            <label>KM rate (Rs)</label>
            <input type="number" value={form.km_rate} onChange={(e) => setForm(f => ({ ...f, km_rate: e.target.value }))} />
            <div className="btns">
              <button className="btn pri" type="submit" disabled={busy}>Add Vehicle</button>
              <button className="btn" type="button" onClick={() => setShowAdd(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {vehicles.length === 0 ? <p className="mut">No vehicles in fleet yet.</p> : (
          <div className="wrap">
            <table className="tl2">
              <thead><tr><th>Number</th><th>Size</th><th>Driver</th><th>Phone</th><th>KM Rate</th><th>Status</th></tr></thead>
              <tbody>
                {vehicles.map((v) => (
                  <tr key={v.id}>
                    <td><b>{v.number}</b></td>
                    <td>{v.vehicle_size || "-"}</td>
                    <td>{v.driver_name || "-"}</td>
                    <td>{v.driver_phone || "-"}</td>
                    <td>{v.km_rate ? `${money(v.km_rate)}/km` : "-"}</td>
                    <td>{v.active ? <Chip cls="ok">Active</Chip> : <Chip cls="grey">Inactive</Chip>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
