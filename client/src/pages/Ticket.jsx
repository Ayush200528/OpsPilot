import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { label, when } from '../format.js';
import { Avatar, Badge, Icon, Loading, Notice } from '../ui.jsx';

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
  return Object.entries(entry.changes || {})
    .map(([key, { to }]) => {
      if (key === 'assignee') return 'changed the assignee';
      if (key === 'confirmation') return `confirmed by ${to}`;
      return `set ${key} to ${label(to).toLowerCase()}`;
    })
    .join(', ');
};

const OPTIONS = {
  status: ['open', 'in_progress', 'resolved', 'closed'],
  priority: ['low', 'medium', 'high', 'urgent'],
  category: ['access', 'hardware', 'software', 'network', 'other'],
};

export default function Ticket({ user }) {
  const { id } = useParams();
  const staff = user.role !== 'requester';
  const [ticket, setTicket] = useState(null);
  const [people, setPeople] = useState([]);
  const [log, setLog] = useState([]);
  const [actions, setActions] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reply, setReply] = useState('');
  const [draft, setDraft] = useState(null);
  const [drafting, setDrafting] = useState(false);
  const [asking, setAsking] = useState(false);
  const [finishing, setFinishing] = useState('');

  const load = useCallback(async () => {
    try {
      setTicket(await api(`/tickets/${id}`));
      if (staff) {
        setLog(await api(`/tickets/${id}/audit`));
        if (user.role === 'it_manager') setPeople(await api('/users/assignable'));
        setActions(await api(`/tickets/${id}/actions`));
      }
    } catch (err) {
      setError(err.message);
    }
  }, [id, staff, user.role]);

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

  if (!ticket) return error ? <Notice>{error}</Notice> : <Loading what="the ticket" />;

  const { suggestion } = ticket;
  const differs = suggestion && (ticket.priority !== suggestion.priority || ticket.category !== suggestion.category);

  const select = (name) => (
    <label className="field">{label(name)}
      <select value={ticket[name]} onChange={(e) => send(`/tickets/${id}`, 'PATCH', { [name]: e.target.value })}>
        {OPTIONS[name].map((o) => <option key={o} value={o}>{label(o)}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <Link to="/tickets" className="back"><Icon name="back" size={16} /> Tickets</Link>
      <header className="page-head">
        <div>
          <h1>{ticket.title}</h1>
          <p className="muted">Raised by {ticket.requester?.name} on {when(ticket.createdAt)}</p>
        </div>
        <div className="badges"><Badge value={ticket.priority} /><Badge value={ticket.status} /><Badge value={ticket.category} /></div>
      </header>

      <div className="split">
        <div className="stack">
          <section className="card"><p className="body">{ticket.description}</p></section>
          <Notice>{error}</Notice>

          {staff && suggestion && (
            <section className="card ai">
              <h2><Icon name="sparkle" size={16} /> AI suggestion</h2>
              <p>Suggests <strong>{label(suggestion.priority).toLowerCase()}</strong> priority, category <strong>{suggestion.category}</strong>.</p>
              <p className="muted">{suggestion.reason}</p>
              {differs
                ? <button className="secondary" onClick={() => send(`/tickets/${id}`, 'PATCH', { priority: suggestion.priority, category: suggestion.category })}>Apply suggestion</button>
                : <p className="muted">This already matches the ticket.</p>}
            </section>
          )}

          {staff && (
            <section className="card">
              <h2>Proposed changes</h2>
              {actions.length === 0 && !notice && <p className="muted">Ask the AI to look at this ticket. Nothing changes until you approve it.</p>}
              {actions.map((a) => (
                <div className="proposal" key={a._id}>
                  <div>
                    <strong>Change {a.field} to {a.display}</strong>
                    <p className="muted">{a.reason}</p>
                  </div>
                  <div className="btn-row">
                    <button disabled={a.field === 'assignee' && user.role !== 'it_manager'} title={a.field === 'assignee' && user.role !== 'it_manager' ? 'Only the IT support manager can approve an assignment' : undefined} onClick={() => decide(a, 'approve')}>Approve</button>
                    <button className="secondary" onClick={() => decide(a, 'reject')}>Reject</button>
                  </div>
                </div>
              ))}
              {notice && <p className="muted">{notice}</p>}
              <button className="secondary" disabled={asking} onClick={propose}>
                <Icon name="sparkle" size={16} /> {asking ? 'Asking AI' : 'Ask AI for changes'}
              </button>
            </section>
          )}

          <section className="card">
            <h2>Conversation</h2>
            {ticket.comments.length === 0 && <p className="muted">No replies yet.</p>}
            {ticket.comments.map((c) => (
              <div className="comment" key={c._id}>
                <Avatar name={c.author?.name} size={30} />
                <div>
                  <div><strong>{c.author?.name}</strong> <time className="muted">{when(c.createdAt)}</time></div>
                  <p className="body">{c.body}</p>
                </div>
              </div>
            ))}
            <form onSubmit={comment} className="reply">
              {draft && (
                <p className="muted">
                  {draft.reply
                    ? `Drafted from: ${draft.sources.map((s) => s.title).join(', ')}. Check it before sending.`
                    : 'The help articles do not cover this ticket, so no draft was written.'}
                </p>
              )}
              <label className="field">Reply
                <textarea required rows={draft?.reply ? 8 : 3} maxLength={3000} value={reply} onChange={(e) => setReply(e.target.value)} />
              </label>
              <div className="btn-row">
                <button>Send reply</button>
                {staff && (
                  <button type="button" className="secondary" disabled={drafting} onClick={suggestReply}>
                    <Icon name="sparkle" size={16} /> {drafting ? 'Drafting' : 'Draft with AI'}
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>

        <aside className="stack">
          {staff ? (
            <>
              <section className="card">
                <h2>Details</h2>
                <label className="field">Status
                  <select value={finishing || ticket.status} onChange={(e) => changeStatus(e.target.value)}>
                    {OPTIONS.status.map((o) => <option key={o} value={o}>{label(o)}</option>)}
                  </select>
                </label>
                {finishing && (
                  <form className="inset" onSubmit={finish}>
                    <label className="field">Requester's code
                      <input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required={user.role !== 'admin'} autoFocus />
                    </label>
                    {user.role === 'admin' && <p className="muted">Leave it empty to override. The override is recorded.</p>}
                    <div className="btn-row">
                      <button>Mark {finishing}</button>
                      <button type="button" className="ghost" onClick={() => setFinishing('')}>Cancel</button>
                    </div>
                  </form>
                )}
                {select('priority')}
                {select('category')}
                {user.role === 'it_manager' ? (
                  <label className="field">Assigned to
                    <select value={ticket.assignee?._id || ''} onChange={(e) => send(`/tickets/${id}`, 'PATCH', { assignee: e.target.value || null })}>
                      <option value="">Unassigned</option>
                      {people.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                    </select>
                  </label>
                ) : (
                  <div className="field">Assigned to
                    <p className="plain-value">{ticket.assignee?.name || 'Nobody yet'}</p>
                    <p className="muted">Only the IT support manager assigns tickets.</p>
                  </div>
                )}
              </section>
              <section className="card">
                <h2>History</h2>
                <ol className="timeline">
                  {log.map((entry) => (
                    <li key={entry._id}>
                      <span>{entry.actor?.name} {describe(entry)}</span>
                      <time className="muted">{when(entry.createdAt)}</time>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          ) : (
            <section className="card">
              <h2>Progress</h2>
              <p><Badge value={ticket.status} /></p>
              <p className="muted">Assigned to {ticket.assignee?.name || 'nobody yet'}</p>
              {ticket.resolutionCode && (
                <div className="code-box">
                  <strong className="code">{ticket.resolutionCode}</strong>
                  <p className="muted">Give this code to the agent only after your problem is fixed.</p>
                </div>
              )}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
