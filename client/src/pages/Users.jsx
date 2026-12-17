import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { label, when } from '../format.js';

export default function Users({ me }) {
  const [users, setUsers] = useState(null);
  const [changes, setChanges] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setUsers(await api('/users'));
      setChanges(await api('/users/role-changes'));
    } catch (err) {
      setError(err.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function setRole(user, role) {
    if (!confirm(`Make ${user.name} ${role === 'requester' ? 'a requester' : `an ${role}`}?`)) return;
    setError('');
    try {
      await api(`/users/${user._id}/role`, { method: 'PATCH', body: { role } });
    } catch (err) {
      setError(err.message);
    }
    await load();
  }

  return (
    <>
      <h1>Users</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!users && !error && <p className="muted">Loading users</p>}
      {users && (
        <ul className="users">
          {users.map((u) => (
            <li key={u._id}>
              <strong>{u.name}</strong>
              <span className="muted">{u.email}</span>
              <select aria-label={`Role of ${u.name}`} value={u.role} disabled={u._id === me.id} onChange={(e) => setRole(u, e.target.value)}>
                {['requester', 'agent', 'admin'].map((r) => <option key={r} value={r}>{label(r)}</option>)}
              </select>
            </li>
          ))}
        </ul>
      )}
      <h2>Recent role changes</h2>
      {changes.length === 0 && <p className="muted">No role changes yet.</p>}
      <ol className="history">
        {changes.map((c) => (
          <li key={c._id}>
            <span>{c.actor?.name} changed {c.target} from {c.changes.from} to {c.changes.to}</span>
            <time className="muted">{when(c.createdAt)}</time>
          </li>
        ))}
      </ol>
    </>
  );
}
