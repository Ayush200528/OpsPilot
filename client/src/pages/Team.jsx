import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { label } from '../format.js';

const range = (l) => (l.startDate === l.endDate ? l.startDate : `${l.startDate} to ${l.endDate}`);
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

export default function Team() {
  const [team, setTeam] = useState(null);
  const [error, setError] = useState('');
  const todayText = new Date().toISOString().slice(0, 10);

  const load = useCallback(
    () => api('/team').then(setTeam).catch((err) => setError(err.message)),
    []
  );
  useEffect(() => { load(); }, [load]);

  async function run(path, method, body) {
    setError('');
    try {
      await api(path, { method, body });
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      await load();
      return false;
    }
  }

  async function assign(event, person) {
    event.preventDefault();
    const form = event.target;
    const body = Object.fromEntries(new FormData(form));
    if (!body.dueDate) delete body.dueDate;
    if (await run('/tasks', 'POST', { ...body, assignee: person._id })) form.reset();
  }

  return (
    <>
      <h1>My team</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!team && !error && <p className="muted">Loading your team</p>}
      {team?.length === 0 && <p className="muted">Nobody reports to you yet. An admin sets this in the Directory.</p>}
      {team?.map((p) => {
        const away = p.upcomingLeaves.find((l) => l.startDate <= todayText);
        return (
          <section className="panel" key={p._id}>
            <h2>{p.name} {away && <span className="muted">(on leave until {away.endDate})</span>}</h2>
            <div className="muted">{p.designation || 'No designation'}, {p.department || 'no department'}</div>
            <p>
              {Object.entries(p.balances).map(([type, b]) => `${label(type)}: ${b.left} left`).join('. ')}
            </p>

            {p.pendingLeaves.map((l) => (
              <div className="panel" key={l._id}>
                <strong>Leave request</strong>: {label(l.type)}, {days(l.days)}, {range(l)}
                <p className="body">{l.reason}</p>
                <button onClick={() => run(`/leaves/${l._id}/decision`, 'POST', { decision: 'approve' })}>Approve</button>
                <button className="quiet" onClick={() => run(`/leaves/${l._id}/decision`, 'POST', { decision: 'reject' })}>Reject</button>
              </div>
            ))}
            {p.upcomingLeaves.filter((l) => l !== away).map((l) => (
              <div className="muted" key={l._id}>Approved leave: {range(l)}</div>
            ))}

            {p.tasks.filter((t) => t.status === 'submitted').map((t) => (
              <form className="panel" key={t._id} onSubmit={(e) => e.preventDefault()}>
                <strong>Marked as done</strong>: {t.title}
                {t.description && <p className="body">{t.description}</p>}
                <label>Note if sending back<input name="note" maxLength={300} onChange={(e) => (t.note = e.target.value)} /></label>
                <button type="button" onClick={() => run(`/tasks/${t._id}/review`, 'POST', { decision: 'approve' })}>Approve work</button>
                <button type="button" className="quiet" onClick={() => run(`/tasks/${t._id}/review`, 'POST', { decision: 'return', note: t.note })}>Send back</button>
              </form>
            ))}

            <h3>Open work</h3>
            {p.tasks.filter((t) => t.status !== 'submitted').length === 0 && <p className="muted">No open tasks.</p>}
            {p.tasks.filter((t) => t.status !== 'submitted').map((t) => (
              <div key={t._id} className="task">
                <span>{t.title}{t.dueDate && <span className="muted"> due {t.dueDate}</span>}</span>
                <select aria-label={`Status of ${t.title}`} value={t.status} onChange={(e) => run(`/tasks/${t._id}`, 'PATCH', { status: e.target.value })}>
                  <option value="todo">To do</option>
                  <option value="in_progress">In progress</option>
                </select>
              </div>
            ))}

            <form onSubmit={(e) => assign(e, p)}>
              <h3>Assign work to {p.name}</h3>
              <label>Task<input name="title" required minLength={3} maxLength={140} /></label>
              <label>Details<textarea name="description" rows={2} maxLength={2000} /></label>
              <label>Due date<input name="dueDate" type="date" min={todayText} /></label>
              <button>Assign task</button>
            </form>
          </section>
        );
      })}
    </>
  );
}
