import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Chip, fmt, money } from "../components/ui";

export default function Projects() {
  const nav = useNavigate();
  const [projects, setProjects] = useState([]);
  const [summaries, setSummaries] = useState({});
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", client: "", lots: 1 });
  const [busy, setBusy] = useState(false);

  async function load() {
    const list = await api.listProjects();
    setProjects(list);
    const sums = {};
    for (const p of list) {
      try { sums[p.code] = await api.projectSummary(p.code); } catch (_) {}
    }
    setSummaries(sums);
  }

  useEffect(() => { load(); }, []);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.createProject({ ...form, lots: Number(form.lots) || 1 });
      setForm({ code: "", name: "", client: "", lots: 1 });
      setShowAdd(false);
      await load();
    } finally { setBusy(false); }
  }

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>Projects</h2>
        <button className="btn pri" onClick={() => setShowAdd(!showAdd)}>+ New Project</button>
      </div>

      {showAdd && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3>Add Project</h3>
          <form onSubmit={add}>
            <div className="row2">
              <div><label>Project code *</label><input value={form.code} onChange={(e) => setForm(f => ({ ...f, code: e.target.value }))} placeholder="e.g. PC2526_1402" /></div>
              <div><label>Name *</label><input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            </div>
            <div className="row2">
              <div><label>Client</label><input value={form.client} onChange={(e) => setForm(f => ({ ...f, client: e.target.value }))} /></div>
              <div><label>Lots</label><input type="number" min={1} value={form.lots} onChange={(e) => setForm(f => ({ ...f, lots: e.target.value }))} /></div>
            </div>
            <div className="btns">
              <button className="btn pri" type="submit" disabled={busy}>Create</button>
              <button className="btn" type="button" onClick={() => setShowAdd(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {projects.length === 0 ? <p className="mut">No projects yet.</p> : (
          <div className="wrap">
            <table className="tl2">
              <thead>
                <tr><th>Code</th><th>Name</th><th>Client</th><th>DOs</th><th>Open</th><th>Done</th><th>Expenses</th></tr>
              </thead>
              <tbody>
                {projects.map((p) => {
                  const s = summaries[p.code];
                  return (
                    <tr key={p.code} className="click" onClick={() => nav(`/dashboard?project=${p.code}`)}>
                      <td style={{ whiteSpace: "nowrap" }}><b>{p.code}</b></td>
                      <td>{p.name}</td>
                      <td>{p.client || "-"}</td>
                      <td>{s ? s.dispatch_count : "-"}</td>
                      <td>{s ? <Chip cls="warn">{s.open}</Chip> : "-"}</td>
                      <td>{s ? <Chip cls="ok">{s.done}</Chip> : "-"}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{s ? money(s.total_expenses) : "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
