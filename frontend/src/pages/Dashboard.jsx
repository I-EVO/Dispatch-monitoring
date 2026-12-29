import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth, ROLE_LABEL } from "../AuthContext";
import { Chip, fmt, stageLabel, stageChipClass } from "../components/ui";

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState("domestic");
  const [summary, setSummary] = useState({ domestic: [], international: [] });
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const [s, c] = await Promise.all([api.dashboardSummary(), api.dashboardCounts()]);
    setSummary(s);
    setCounts(c);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const rows = summary[tab] || [];

  return (
    <>
      <div className="hero">
        <div>
          <div className="lab">Operations</div>
          <h2>Dispatch &amp; Logistics Control</h2>
          <div className="me">Signed in as {user?.name}{user && user.name !== ROLE_LABEL[user.role] ? ` · ${ROLE_LABEL[user.role]}` : ""}</div>
        </div>
        <div className="tag">Design | Demonstrate | Deliver</div>
      </div>

      {counts && (
        <div className="grid g4 dgrid">
          <div className="big"><div className="n">{counts.domestic_open}</div><div className="l">Domestic open</div></div>
          <div className="big"><div className="n">{counts.international_open}</div><div className="l">International open</div></div>
          <div className="big red"><div className="n">{counts.flagged}</div><div className="l">Flagged (&lt;72h)</div></div>
          <div className="big red"><div className="n">{counts.overdue}</div><div className="l">Overdue / breached</div></div>
        </div>
      )}

      <div className="tabs">
        <button className={tab === "domestic" ? "on" : ""} onClick={() => setTab("domestic")}>Domestic</button>
        <button className={tab === "international" ? "on" : ""} onClick={() => setTab("international")}>International</button>
      </div>

      <div className="card">
        <h3>{tab === "domestic" ? "Domestic Dispatch Requests" : "International Dispatch Requests"}</h3>
        {loading ? (
          <p className="mut">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="mut">No requests yet.</p>
        ) : (
          <div className="wrap">
            <table className="tl2">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Project code</th>
                  <th>Stage</th>
                  <th>Owner</th>
                  <th>Raised</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="click" onClick={() => nav(`/requests/${r.id}`)}>
                    <td style={{ whiteSpace: "nowrap" }}><b>{r.id}</b></td>
                    <td style={{ whiteSpace: "nowrap" }}>{r.project_code}</td>
                    <td>{stageLabel(r.stage)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{ROLE_LABEL[r.owner] || r.owner || "-"}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{fmt(r.created_at)}</td>
                    <td style={{ whiteSpace: "nowrap" }}><Chip cls={r.flag === "red" ? "bad" : r.flag === "green" ? "ok" : "warn"}>
                      {r.flag === "red" ? "Flagged / overdue" : r.flag === "green" ? "Completed" : "In progress"}
                    </Chip></td>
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
