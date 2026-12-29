import { useEffect, useState } from "react";
import { api } from "../api";
import { Chip } from "../components/ui";
import { ROLE_LABEL } from "../AuthContext";

export default function Users() {
  const [users, setUsers] = useState([]);

  useEffect(() => { api.listUsers().then(setUsers); }, []);

  return (
    <>
      <h2>Users &amp; Roles</h2>
      <div className="card">
        <div className="wrap">
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>CC on every request</th><th>Status</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.email}</td>
                  <td>{ROLE_LABEL[u.role] || u.role}</td>
                  <td>{u.cc_default ? <Chip cls="blue">CC</Chip> : "-"}</td>
                  <td>{u.active ? <Chip cls="ok">Active</Chip> : <Chip cls="grey">Inactive</Chip>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
