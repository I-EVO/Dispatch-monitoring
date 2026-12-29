import { useEffect, useState } from "react";
import { api } from "../api";
import { Chip } from "../components/ui";

export default function Vendors() {
  const [vendors, setVendors] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", contact: "", phone: "", email: "", region: "" });
  const [busy, setBusy] = useState(false);

  async function load() { setVendors(await api.listVendors()); }
  useEffect(() => { load(); }, []);

  async function add(e) {
    e.preventDefault();
    if (!form.name) return;
    setBusy(true);
    try {
      await api.createVendor(form);
      setForm({ name: "", contact: "", phone: "", email: "", region: "" });
      setShowAdd(false);
      await load();
    } finally { setBusy(false); }
  }

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>Truck Vendors</h2>
        <button className="btn pri" onClick={() => setShowAdd(!showAdd)}>+ Add Vendor</button>
      </div>

      {showAdd && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3>New Vendor</h3>
          <form onSubmit={add}>
            <div className="row2">
              <div><label>Name *</label><input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} /></div>
              <div><label>Contact person</label><input value={form.contact} onChange={(e) => setForm(f => ({ ...f, contact: e.target.value }))} /></div>
            </div>
            <div className="row2">
              <div><label>Phone</label><input value={form.phone} onChange={(e) => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
              <div><label>Email</label><input value={form.email} onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))} /></div>
            </div>
            <label>Region</label>
            <input value={form.region} onChange={(e) => setForm(f => ({ ...f, region: e.target.value }))} placeholder="e.g. North India" />
            <div className="btns">
              <button className="btn pri" type="submit" disabled={busy}>Create Vendor</button>
              <button className="btn" type="button" onClick={() => setShowAdd(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {vendors.length === 0 ? <p className="mut">No vendors yet.</p> : (
          <div className="wrap">
            <table className="tl2">
              <thead><tr><th>Name</th><th>Contact</th><th>Phone</th><th>Email</th><th>Region</th><th>Status</th></tr></thead>
              <tbody>
                {vendors.map((v) => (
                  <tr key={v.id}>
                    <td><b>{v.name}</b></td>
                    <td>{v.contact || "-"}</td>
                    <td>{v.phone || "-"}</td>
                    <td>{v.email || "-"}</td>
                    <td>{v.region || "-"}</td>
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
