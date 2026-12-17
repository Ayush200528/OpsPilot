import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Directory({ me }) {
  const [people, setPeople] = useState(null);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(
    () => api('/users/directory').then(setPeople).catch((err) => setError(err.message)),
    []
  );
  useEffect(() => { load(); }, [load]);

  async function save(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.target));
    body.manager ||= null;
    setError('');
    try {
      await api(`/users/${editing}/profile`, { method: 'PATCH', body });
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const term = search.trim().toLowerCase();
  const shown = people?.filter((p) =>
    [p.name, p.email, p.department, p.designation].join(' ').toLowerCase().includes(term)
  );

  return (
    <>
      <div className="toolbar">
        <h1>Directory</h1>
        <input className="search" aria-label="Search people" placeholder="Search name or department" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!people && !error && <p className="muted">Loading people</p>}
      {shown?.length === 0 && <p className="muted">No one matches that search.</p>}
      {shown?.map((p) => (
        <div className="panel" key={p._id}>
          <strong>{p.name}</strong> <span className="muted">{p.email}</span>
          <div>{p.designation || 'No designation'}, {p.department || 'no department'}</div>
          <div className="muted">Reports to {p.manager?.name || 'nobody'}</div>
          {me.role === 'admin' && editing !== p._id && (
            <button className="quiet" onClick={() => setEditing(p._id)}>Edit profile</button>
          )}
          {editing === p._id && (
            <form onSubmit={save}>
              <label>Designation<input name="designation" defaultValue={p.designation} maxLength={60} /></label>
              <label>Department<input name="department" defaultValue={p.department} maxLength={60} /></label>
              <label>Manager
                <select name="manager" defaultValue={p.manager?._id || ''}>
                  <option value="">Nobody</option>
                  {people.filter((m) => m._id !== p._id).map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
                </select>
              </label>
              <button>Save profile</button>
              <button type="button" className="quiet" onClick={() => setEditing(null)}>Cancel</button>
            </form>
          )}
        </div>
      ))}
    </>
  );
}
