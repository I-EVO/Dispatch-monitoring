const BASE = "/api";

function token() {
  return localStorage.getItem("ievo_token") || "";
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const t = token();
  if (t) headers.Authorization = `Bearer ${t}`;
  const res = await fetch(BASE + path, { ...options, headers });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch (_) {}
    const err = new Error(detail || "Request failed");
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  login: (user_id, password) =>
    request("/auth/login", { method: "POST", body: JSON.stringify({ user_id, password }) }),
  me: () => request("/auth/me"),

  listRequests: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
    return request(`/requests${qs.toString() ? "?" + qs.toString() : ""}`);
  },
  getRequest: (id) => request(`/requests/${id}`),
  createRequest: (body) => request("/requests", { method: "POST", body: JSON.stringify(body) }),
  dispatchDecision: (id, body) =>
    request(`/requests/${id}/dispatch-decision`, { method: "POST", body: JSON.stringify(body) }),
  infoNeeded: (id, note) =>
    request(`/requests/${id}/info-needed`, { method: "POST", body: JSON.stringify({ note }) }),
  infoReply: (id, note) =>
    request(`/requests/${id}/info-reply`, { method: "POST", body: JSON.stringify({ note }) }),

  bookTruck: (id, body) => request(`/requests/${id}/trucks`, { method: "POST", body: JSON.stringify(body) }),
  updateDriver: (id, truckId, body) =>
    request(`/requests/${id}/trucks/${truckId}/driver`, { method: "PATCH", body: JSON.stringify(body) }),
  updateTruckStatus: (id, truckId, body) =>
    request(`/requests/${id}/trucks/${truckId}/status`, { method: "PATCH", body: JSON.stringify(body) }),
  updateTruckDocs: (id, truckId, body) =>
    request(`/requests/${id}/trucks/${truckId}/docs`, { method: "PATCH", body: JSON.stringify(body) }),
  truckWaterTest: (id, truckId, passed) =>
    request(`/requests/${id}/trucks/${truckId}/water-test`, { method: "POST", body: JSON.stringify({ passed }) }),
  confirmLoad: (id, truckId) => request(`/requests/${id}/trucks/${truckId}/load`, { method: "POST" }),
  truckGateIn: (id, truckId) => request(`/requests/${id}/trucks/${truckId}/gate-in`, { method: "POST" }),
  truckGateOut: (id, truckId) => request(`/requests/${id}/trucks/${truckId}/gate-out`, { method: "POST" }),
  facilityStatus: (id) => request(`/requests/${id}/facility-status`, { method: "POST" }),

  approverDecision: (id, body) =>
    request(`/requests/${id}/approver-decision`, { method: "POST", body: JSON.stringify(body) }),
  bookContainer: (id, body) => request(`/requests/${id}/containers`, { method: "POST", body: JSON.stringify(body) }),
  containerWaterTest: (id, cid, passed) =>
    request(`/requests/${id}/containers/${cid}/water-test`, { method: "POST", body: JSON.stringify({ passed }) }),
  containerStatus: (id, cid, status) =>
    request(`/requests/${id}/containers/${cid}/status`, { method: "POST", body: JSON.stringify({ status }) }),
  containerExit: (id, cid) => request(`/requests/${id}/containers/${cid}/exit`, { method: "POST" }),

  listExpenses: (id) => request(`/requests/${id}/expenses`),
  addExpense: (id, body) => request(`/requests/${id}/expenses`, { method: "POST", body: JSON.stringify(body) }),
  deleteExpense: (id, expId) => request(`/requests/${id}/expenses/${expId}`, { method: "DELETE" }),

  listTrack: (id) => request(`/requests/${id}/track`),
  addTrack: (id, body) => request(`/requests/${id}/track`, { method: "POST", body: JSON.stringify(body) }),

  listProjects: () => request("/projects"),
  getProject: (code) => request(`/projects/${code}`),
  createProject: (body) => request("/projects", { method: "POST", body: JSON.stringify(body) }),
  projectSummary: (code) => request(`/projects/${code}/summary`),

  listVendors: () => request("/vendors"),
  createVendor: (body) => request("/vendors", { method: "POST", body: JSON.stringify(body) }),

  listFleet: () => request("/fleet"),
  addVehicle: (body) => request("/fleet", { method: "POST", body: JSON.stringify(body) }),

  audit: (id) => request(`/requests/${id}/audit`),
  dashboardSummary: () => request("/dashboard/summary"),
  dashboardCounts: () => request("/dashboard/counts"),
  notifications: () => request("/notifications"),
  listUsers: () => request("/users"),
};

export function setToken(t) {
  if (t) localStorage.setItem("ievo_token", t);
  else localStorage.removeItem("ievo_token");
}
