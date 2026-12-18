import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Avatar, Badge, Empty, Loading, Notice, PageHeader } from '../ui.jsx';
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
      <PageHeader title="Users" text="Control who can work on tickets and manage the desk." />
      <Notice>{error}</Notice>
      {!users && !error && <Loading what="users" />}
      <div className="split">
        {users && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Person</th><th>Role</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <span className="person-line"><Avatar name={u.name} size={32} />
                        <span><strong>{u.name}</strong> {u._id === me.id && <Badge value="open" text="You" />}<div className="sub">{u.email}</div></span>
                      </span>
                    </td>
                    <td>
                      <select aria-label={`Role of ${u.name}`} value={u.role} disabled={u._id === me.id} onChange={(e) => setRole(u, e.target.value)}>
                        {['requester', 'agent', 'admin'].map((r) => <option key={r} value={r}>{label(r)}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <section className="card">
          <h2>Recent role changes</h2>
          {changes.length === 0 && <Empty title="No role changes yet" />}
          <ol className="timeline">
            {changes.map((c) => (
              <li key={c._id}>
                <span>{c.actor?.name} changed {c.target} from {c.changes.from} to {c.changes.to}</span>
                <time className="muted">{when(c.createdAt)}</time>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
