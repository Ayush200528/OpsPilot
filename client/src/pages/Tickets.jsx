import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { Avatar, Badge, Empty, Icon, Loading, Notice, PageHeader } from '../ui.jsx';
import { label, when } from '../format.js';

export default function Tickets({ user }) {
  const navigate = useNavigate();
  const staff = user.role !== 'requester';
  const [tickets, setTickets] = useState(null);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api(`/tickets${status ? `?status=${status}` : ''}`)
      .then((data) => current && (setError(''), setTickets(data)))
      .catch((err) => current && setError(err.message));
    return () => { current = false; };
  }, [status, creating]);

  async function create(event) {
    event.preventDefault();
    try {
      await api('/tickets', { method: 'POST', body: Object.fromEntries(new FormData(event.target)) });
      setCreating(false);
    } catch (err) {
      setError(err.message);
    }
  }

  const term = search.trim().toLowerCase();
  const shown = tickets?.filter(
    (t) => (!priority || t.priority === priority) && (!term || `${t.title} ${t.requester?.name || ''}`.toLowerCase().includes(term))
  );

  return (
    <>
      <PageHeader title="Tickets" text={staff ? 'Every request across the company.' : 'Requests you have raised.'}>
        <button onClick={() => setCreating(!creating)}>
          {creating ? 'Cancel' : <><Icon name="plus" size={16} /> New ticket</>}
        </button>
      </PageHeader>

      {creating && (
        <form className="card form-card" onSubmit={create}>
          <h2>Raise a ticket</h2>
          <label className="field">Title<input name="title" required minLength={5} maxLength={140} autoFocus placeholder="For example: VPN keeps disconnecting" /></label>
          <label className="field">What is happening?<textarea name="description" required minLength={10} rows={4} placeholder="Say what you tried and what you saw." /></label>
          <label className="field narrow">Category
            <select name="category" defaultValue="other">
              {['access', 'hardware', 'software', 'network', 'other'].map((c) => <option key={c} value={c}>{label(c)}</option>)}
            </select>
          </label>
          <div><button>Raise ticket</button></div>
        </form>
      )}

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={16} />
          <input aria-label="Search tickets" placeholder="Search by title or person" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any status</option>
          {['open', 'in_progress', 'resolved', 'closed'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <select aria-label="Filter by priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">Any priority</option>
          {['urgent', 'high', 'medium', 'low'].map((p) => <option key={p} value={p}>{label(p)}</option>)}
        </select>
      </div>

      <Notice>{error}</Notice>
      {!tickets && !error && <Loading what="tickets" />}
      {shown?.length === 0 && <Empty title="No tickets match">Change the filters, or use New ticket to raise one.</Empty>}
      {shown?.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Ticket</th><th>Priority</th><th>Status</th><th className="hide-sm">Assigned to</th><th className="hide-sm">Raised</th></tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t._id} className="row-link" onClick={() => navigate(`/tickets/${t._id}`)}>
                  <td>
                    <Link to={`/tickets/${t._id}`} onClick={(e) => e.stopPropagation()}>{t.title}</Link>
                    <div className="sub">{label(t.category)}{staff && t.requester && `, raised by ${t.requester.name}`}</div>
                  </td>
                  <td><Badge value={t.priority} /></td>
                  <td><Badge value={t.status} /></td>
                  <td className="hide-sm">
                    {t.assignee ? <span className="person-line"><Avatar name={t.assignee.name} size={24} /> {t.assignee.name}</span> : <span className="muted">Unassigned</span>}
                  </td>
                  <td className="hide-sm muted">{when(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
