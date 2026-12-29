import { createContext, useContext, useEffect, useState } from "react";
import { api, setToken } from "./api";

const Ctx = createContext(null);

export const ROLE_LABEL = {
  superadmin: "Super admin",
  pmc: "PMC",
  dispatch: "Dispatch team",
  logistics: "Logistics team",
  coordinator: "Truck coordinator (Meerut)",
  quality: "Quality team",
  finance: "Finance team",
  export: "Export shipping (Dinesh)",
  approver: "Approver (Ojas)",
  cfo: "Leadership",
  viewer: "View only",
  vendor: "Truck vendor",
  purchase: "Purchase team",
  installation: "Installation / site team",
  security: "Security (factory gate)",
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.me().then(setUser).catch(() => setToken(null)).finally(() => setLoading(false));
  }, []);

  async function login(userId, password) {
    const res = await api.login(userId, password);
    setToken(res.access_token);
    setUser(res.user);
  }

  function logout() {
    setToken(null);
    setUser(null);
  }

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
