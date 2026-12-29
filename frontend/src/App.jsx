import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import NewRequest from "./pages/NewRequest";
import RequestDetail from "./pages/RequestDetail";
import Users from "./pages/Users";
import Projects from "./pages/Projects";
import Vendors from "./pages/Vendors";
import Fleet from "./pages/Fleet";

function Private({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="mut" style={{ padding: 24 }}>Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { user, loading } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={loading ? null : user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
      <Route path="/new" element={<Private><NewRequest /></Private>} />
      <Route path="/requests/:id" element={<Private><RequestDetail /></Private>} />
      <Route path="/projects" element={<Private><Projects /></Private>} />
      <Route path="/vendors" element={<Private><Vendors /></Private>} />
      <Route path="/fleet" element={<Private><Fleet /></Private>} />
      <Route path="/users" element={<Private><Users /></Private>} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
