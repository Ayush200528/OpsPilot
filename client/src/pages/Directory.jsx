import { Fragment, useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Avatar, Empty, Icon, Loading, Notice, PageHeader } from '../ui.jsx';

export default function Directory({ me }) {
  const [people, setPeople] = useState(null);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => api('/users/directory').then(setPeople).catch((err) => setError(err.message)), []);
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
  const shown = people?.filter((p) => [p.name, p.email, p.department, p.designation].join(' ').toLowerCase().includes(term));
  const admin = me.role === 'admin';

  return (
    <>
      <PageHeader title="Directory" text="Everyone in the company, and who they report to.">
        <label className="search">
          <Icon name="search" size={16} />
          <input aria-label="Search people" placeholder="Search name or department" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </PageHeader>
      <Notice>{error}</Notice>
      {!people && !error && <Loading what="people" />}
      {shown?.length === 0 && <Empty title="No one matches that search" />}
      {shown?.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Person</th><th className="hide-sm">Department</th><th className="hide-sm">Reports to</th>{admin && <th />}</tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <Fragment key={p._id}>
                  <tr>
                    <td>
                      <span className="person-line"><Avatar name={p.name} size={34} />
                        <span><strong>{p.name}</strong><div className="sub">{p.designation || 'No designation'}, {p.email}</div></span>
                      </span>
                    </td>
                    <td className="hide-sm">{p.department || <span className="muted">None</span>}</td>
                    <td className="hide-sm">{p.manager?.name || <span className="muted">Nobody</span>}</td>
                    {admin && <td className="right">{editing !== p._id && <button className="ghost" onClick={() => setEditing(p._id)}>Edit</button>}</td>}
                  </tr>
                  {editing === p._id && (
                    <tr className="edit-row">
                      <td colSpan={4}>
                        <form className="inline-form" onSubmit={save}>
                          <label className="field">Designation<input name="designation" defaultValue={p.designation} maxLength={60} /></label>
                          <label className="field">Department<input name="department" defaultValue={p.department} maxLength={60} /></label>
                          <label className="field">Manager
                            <select name="manager" defaultValue={p.manager?._id || ''}>
                              <option value="">Nobody</option>
                              {people.filter((m) => m._id !== p._id).map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
                            </select>
                          </label>
                          <div className="btn-row">
                            <button>Save</button>
                            <button type="button" className="ghost" onClick={() => setEditing(null)}>Cancel</button>
                          </div>
                        </form>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
