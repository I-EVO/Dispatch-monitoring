import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth, ROLE_LABEL } from "../AuthContext";

const NAV_BY_ROLE = {
  pmc: [["/dashboard", "Dashboard"], ["/new", "New Request"], ["/projects", "Projects"]],
  dispatch: [["/dashboard", "Dashboard"], ["/projects", "Projects"]],
  logistics: [["/dashboard", "Dashboard"], ["/vendors", "Vendors"], ["/fleet", "Fleet"]],
  coordinator: [["/dashboard", "Dashboard"]],
  quality: [["/dashboard", "Dashboard"]],
  finance: [["/dashboard", "Dashboard"], ["/projects", "Projects"], ["/expenses", "Expenses"]],
  export: [["/dashboard", "Dashboard"]],
  approver: [["/dashboard", "Dashboard"], ["/projects", "Projects"]],
  cfo: [["/dashboard", "Dashboard"], ["/projects", "Projects"]],
  viewer: [["/dashboard", "Dashboard"]],
  vendor: [["/dashboard", "Dashboard"]],
  purchase: [["/dashboard", "Dashboard"]],
  installation: [["/dashboard", "Dashboard"]],
  security: [["/dashboard", "Dashboard"]],
  superadmin: [["/dashboard", "Dashboard"], ["/new", "New Request"], ["/projects", "Projects"], ["/vendors", "Vendors"], ["/fleet", "Fleet"], ["/users", "Users"]],
};

function initials(name) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = useNavigate();
  const items = (user && NAV_BY_ROLE[user.role]) || [["/dashboard", "Dashboard"]];

  return (
    <>
      <div className="pin" id="pin">
        <header className="top">
          <Link className="brand" to="/dashboard" title="Go to dashboard">
            <div style={{
              width: 60, height: 60, borderRadius: 8, background: "var(--ink)", color: "#fff",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 700, fontSize: 18, letterSpacing: "0.04em",
            }}>I.EVO</div>
            <span className="bdiv"></span>
            <div>
              <h1>Dispatch Tracker</h1>
              <div className="sub">Domestic &amp; International Logistics</div>
            </div>
          </Link>
          <div className="who">
            {user && user.role === "pmc" && (
              <Link id="newBtn" className="btn pri" to="/new">+ New Request</Link>
            )}
            {user && (
              <div className="userbox">
                <button
                  id="userBtn"
                  className="ubtn"
                  aria-haspopup="true"
                  aria-expanded={menuOpen}
                  aria-label="Account menu"
                  onClick={() => setMenuOpen((o) => !o)}
                >
                  <span className="avw">
                    <span className="av" style={{ background: "var(--red)" }}>{initials(user.name)}</span>
                    <span className="dot"></span>
                  </span>
                  <span className="un">{user.name}</span>
                  <svg className="uc" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ verticalAlign: "middle", flex: "none" }}>
                    <path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {menuOpen && (
                  <div id="userMenu" className="umenu">
                    <div className="uh">Signed in</div>
                    <div className="ui on">
                      <span className="av" style={{ background: "var(--ink)" }}>{initials(user.name)}</span>
                      <span><b>{user.name}</b><em>{ROLE_LABEL[user.role] || user.role}</em></span>
                    </div>
                    <button className="ui uout" onClick={() => { logout(); nav("/login"); }}>
                      <span><b>Sign out</b></span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>
        <nav id="nav">
          {items.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "on" : "")}>
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <main id="app">{children}</main>
      <footer className="foot">
        <div className="tag">Design | Demonstrate | Deliver</div>
        <div>I.EVO &middot; Iraj Evolution Design Company Pvt Ltd</div>
        <div>Head office: 8-D New Fatehpura, Udaipur, Rajasthan 313004 &middot; Factory: Sukhdevi Nagar, Bedla, Udaipur 313001</div>
        <div>+91 63772 06835 &middot; info@ievo.co.in</div>
      </footer>
    </>
  );
}
