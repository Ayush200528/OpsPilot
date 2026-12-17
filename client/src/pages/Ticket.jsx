import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { label, when } from '../format.js';

const describe = (entry) => {
  if (entry.action === 'ticket.created') return 'raised this ticket';
  if (entry.action === 'ticket.commented') return 'added a comment';
  if (entry.action === 'ticket.ai_draft') return 'asked AI to draft a reply';
  if (entry.action.startsWith('action.')) {
    const { field, to } = entry.changes;
    const change = `${field} to ${to}`;
    if (entry.action === 'action.proposed') return `asked AI, which proposed changing ${change}`;
    return `${entry.action.slice(7)} the AI proposal to change ${change}`;
  }
  const fields = Object.entries(entry.changes || {}).map(([key, { to }]) => {
    if (key === 'assignee') return 'changed the assignee';
    if (key === 'confirmation') return `confirmed by ${to}`;
    return `set ${key} to ${label(to).toLowerCase()}`;
  });
  return fields.join(', ');
};

export default function Ticket({ user }) {
  const { id } = useParams();
  const staff = user.role !== 'requester';
  const [ticket, setTicket] = useState(null);
  const [people, setPeople] = useState([]);
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [draft, setDraft] = useState(null);
  const [drafting, setDrafting] = useState(false);
  const [actions, setActions] = useState([]);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState('');
  const [finishing, setFinishing] = useState('');

  const load = useCallback(async () => {
    try {
      setTicket(await api(`/tickets/${id}`));
      if (staff) {
        setLog(await api(`/tickets/${id}/audit`));
        setPeople(await api('/users/staff'));
        setActions(await api(`/tickets/${id}/actions`));
      }
    } catch (err) {
      setError(err.message);
    }
  }, [id, staff]);

  useEffect(() => { load(); }, [load]);

  async function send(path, method, body) {
    setError('');
    try {
      await api(path, { method, body });
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function comment(event) {
    event.preventDefault();
    if (await send(`/tickets/${id}/comments`, 'POST', { body: reply })) {
      setReply('');
      setDraft(null);
    }
  }

  const done = (status) => status === 'resolved' || status === 'closed';

  function changeStatus(status) {
    if (done(status) && !done(ticket.status)) return setFinishing(status);
    setFinishing('');
    send(`/tickets/${id}`, 'PATCH', { status });
  }

  async function finish(event) {
    event.preventDefault();
    const code = new FormData(event.target).get('code');
    if (await send(`/tickets/${id}`, 'PATCH', { status: finishing, ...(code && { code }) })) setFinishing('');
  }

  async function propose() {
    setError('');
    setNotice('');
    setAsking(true);
    try {
      const result = await api(`/tickets/${id}/actions`, { method: 'POST' });
      if (!result.length) setNotice('The AI has no changes to propose.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setAsking(false);
    }
  }

  async function decide(action, decision) {
    // Reload after a failure too, so an out-of-date proposal disappears.
    if (!(await send(`/tickets/${id}/actions/${action._id}`, 'POST', { decision }))) await load();
  }

  async function suggestReply() {
    setError('');
    setDraft(null);
    setDrafting(true);
    try {
      const result = await api(`/tickets/${id}/draft`, { method: 'POST' });
      setDraft(result);
      if (result.reply) setReply(result.reply);
      setLog(await api(`/tickets/${id}/audit`));
    } catch (err) {
      setError(err.message);
    } finally {
      setDrafting(false);
    }
  }

  if (!ticket) return <p className={error ? 'error' : 'muted'}>{error || 'Loading ticket'}</p>;

  const picker = (name, options) => (
    <label>{label(name)}
      <select value={ticket[name]} onChange={(e) => send(`/tickets/${id}`, 'PATCH', { [name]: e.target.value })}>
        {options.map((o) => <option key={o} value={o}>{label(o)}</option>)}
      </select>
    </label>
  );

  return (
    <div className="detail">
      <article>
        <h1>{ticket.title}</h1>
        <p className="muted">Raised by {ticket.requester?.name} on {when(ticket.createdAt)}</p>
        <p className="body">{ticket.description}</p>
        {staff && ticket.suggestion && (
          <section className="panel">
            <strong>AI suggestion: {ticket.suggestion.priority} priority, {ticket.suggestion.category}</strong>
            <p>{ticket.suggestion.reason}</p>
            {(ticket.priority !== ticket.suggestion.priority || ticket.category !== ticket.suggestion.category) ? (
              <button onClick={() => send(`/tickets/${id}`, 'PATCH', { priority: ticket.suggestion.priority, category: ticket.suggestion.category })}>
                Apply suggestion
              </button>
            ) : (
              <span className="muted">Matches the ticket</span>
            )}
          </section>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {staff && (
          <section>
            <h2>Proposed changes</h2>
            {actions.map((a) => (
              <div className="panel" key={a._id}>
                <strong>Change {a.field} to {a.display}</strong>
                <p>{a.reason}</p>
                <button onClick={() => decide(a, 'approve')}>Approve</button>
                <button className="quiet" onClick={() => decide(a, 'reject')}>Reject</button>
              </div>
            ))}
            {notice && <p className="muted">{notice}</p>}
            <button disabled={asking} onClick={propose}>{asking ? 'Asking AI' : 'Ask AI for changes'}</button>
          </section>
        )}
        <h2>Conversation</h2>
        {ticket.comments.length === 0 && <p className="muted">No replies yet.</p>}
        {ticket.comments.map((c) => (
          <div className="comment" key={c._id}>
            <strong>{c.author?.name}</strong> <time className="muted">{when(c.createdAt)}</time>
            <p className="body">{c.body}</p>
          </div>
        ))}
        <form onSubmit={comment}>
          {draft && (
            <p className="muted">
              {draft.reply
                ? `Drafted from: ${draft.sources.map((s) => s.title).join(', ')}. Check it before sending.`
                : 'The help articles do not cover this ticket, so no draft was written.'}
            </p>
          )}
          <label>Reply<textarea required rows={draft?.reply ? 8 : 3} maxLength={3000} value={reply} onChange={(e) => setReply(e.target.value)} /></label>
          <button>Send reply</button>
          {staff && (
            <button type="button" className="quiet" disabled={drafting} onClick={suggestReply}>
              {drafting ? 'Drafting' : 'Draft with AI'}
            </button>
          )}
        </form>
      </article>
      <aside>
        {staff ? (
          <>
            <label>Status
              <select value={finishing || ticket.status} onChange={(e) => changeStatus(e.target.value)}>
                {['open', 'in_progress', 'resolved', 'closed'].map((o) => <option key={o} value={o}>{label(o)}</option>)}
              </select>
            </label>
            {finishing && (
              <form className="panel" onSubmit={finish}>
                <label>Requester's code<input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required={user.role !== 'admin'} autoFocus /></label>
                {user.role === 'admin' && <p className="muted">Leave empty to override. The override is recorded.</p>}
                {error && <p className="error" role="alert">{error}</p>}
                <button>Mark {finishing}</button>
                <button type="button" className="quiet" onClick={() => setFinishing('')}>Cancel</button>
              </form>
            )}
            {picker('priority', ['low', 'medium', 'high', 'urgent'])}
            {picker('category', ['access', 'hardware', 'software', 'network', 'other'])}
            <label>Assignee
              <select value={ticket.assignee?._id || ''} onChange={(e) => send(`/tickets/${id}`, 'PATCH', { assignee: e.target.value || null })}>
                <option value="">Unassigned</option>
                {people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </label>
            <h2>History</h2>
            <ol className="history">
              {log.map((entry) => (
                <li key={entry._id}>
                  <span>{entry.actor?.name} {describe(entry)}</span>
                  <time className="muted">{when(entry.createdAt)}</time>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <p>Status: {label(ticket.status)}<br />Assigned to: {ticket.assignee?.name || 'nobody yet'}</p>
            {ticket.resolutionCode && (
              <div className="panel">
                <strong className="code">{ticket.resolutionCode}</strong>
                <p>Give this code to the agent only after your problem is fixed.</p>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
