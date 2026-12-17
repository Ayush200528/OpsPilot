import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { label, when } from '../format.js';

export default function Tickets({ user }) {
  const [tickets, setTickets] = useState(null);
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setError('');
    api(`/tickets${status ? `?status=${status}` : ''}`)
      .then((data) => current && setTickets(data))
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

  return (
    <>
      <div className="toolbar">
        <h1>{user.role === 'requester' ? 'My tickets' : 'All tickets'}</h1>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any status</option>
          {['open', 'in_progress', 'resolved', 'closed'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <button onClick={() => setCreating(!creating)}>{creating ? 'Cancel' : 'New ticket'}</button>
      </div>

      {creating && (
        <form className="panel" onSubmit={create}>
          <label>Title<input name="title" required minLength={5} maxLength={140} autoFocus /></label>
          <label>What is happening?<textarea name="description" required minLength={10} rows={4} /></label>
          <label>Category
            <select name="category" defaultValue="other">
              {['access', 'hardware', 'software', 'network', 'other'].map((c) => <option key={c} value={c}>{label(c)}</option>)}
            </select>
          </label>
          <button>Raise ticket</button>
        </form>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {!tickets && !error && <p className="muted">Loading tickets</p>}
      {tickets?.length === 0 && <p className="muted">No tickets here. Use New ticket to raise one.</p>}
      {tickets?.length > 0 && (
        <ul className="tickets">
          {tickets.map((t) => (
            <li key={t._id} className={t.priority}>
              <Link to={`/tickets/${t._id}`}>
                <strong>{t.title}</strong>
                <span>{label(t.priority)}</span>
                <span>{label(t.status)}</span>
                <span className="muted">{t.assignee?.name || 'Unassigned'}</span>
                <time className="muted">{when(t.createdAt)}</time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
