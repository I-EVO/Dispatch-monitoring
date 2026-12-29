import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, ROLE_LABEL } from "../AuthContext";

const DEMO_LOGINS = [
  ["pmc", "PMC Team"],
  ["dispatch", "Dispatch Team"],
  ["logistics", "Logistics Team"],
  ["coordinator", "Truck Coordinator"],
  ["quality", "Quality Team"],
  ["dinesh", "Dinesh (Export)"],
  ["ojas", "Ojas (Approver)"],
  ["ravi", "Ravi Taparia (CFO)"],
  ["finance", "Finance Team"],
  ["purchase", "Purchase Team"],
  ["install", "Installation Team"],
  ["security", "Security Gate"],
  ["admin", "Super Admin"],
];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await login(userId, password);
      nav("/dashboard");
    } catch (ex) {
      setErr(ex.message || "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
      <div className="login">
        <div className="lside">
          <div style={{
            width: 64, height: 64, borderRadius: 8, background: "#fff", color: "var(--ink)",
            display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700,
          }}>I.EVO</div>
          <div className="lab">Operations Platform</div>
          <h2>Dispatch &amp; Logistics</h2>
          <p>Sign in to raise, review and track every domestic and international dispatch request.</p>
          <div className="tag">Design | Demonstrate | Deliver</div>
        </div>
        <div className="lform">
          <h2>Sign in</h2>
          <p className="note">Use your I.EVO account.</p>
          <form onSubmit={submit}>
            <label htmlFor="uid">User ID</label>
            <input id="uid" value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="e.g. pmc" autoFocus />
            <label htmlFor="pw">Password</label>
            <div className="pw">
              <input id="pw" type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="xbtn" onClick={() => setShowPw((s) => !s)}>{showPw ? "Hide" : "Show"}</button>
            </div>
            <div className="err">{err}</div>
            <div className="btns">
              <button className="btn pri" type="submit" disabled={busy}>{busy ? "Signing in..." : "Sign In"}</button>
            </div>
          </form>
        </div>
      </div>

      <div className="ldemo">
        <h3>Demo accounts</h3>
        <p className="note">Demo password for every account: <code>ievo@123</code></p>
        <div className="dchips">
          {DEMO_LOGINS.map(([id, name]) => (
            <button key={id} className="dchip" onClick={() => { setUserId(id); setPassword("ievo@123"); }}>
              <span className="av" style={{ background: "var(--ink)" }}>{name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>
              <span><b>{name}</b><em>{id}</em></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
