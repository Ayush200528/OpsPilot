import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Avatar, Badge, Empty, Loading, Notice, PageHeader } from '../ui.jsx';
import { label } from '../format.js';
import { Balances } from './Leave.jsx';

const range = (l) => (l.startDate === l.endDate ? l.startDate : `${l.startDate} to ${l.endDate}`);
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

export default function Team() {
  const [team, setTeam] = useState(null);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState({});
  const todayText = new Date().toISOString().slice(0, 10);

  const load = useCallback(() => api('/team').then(setTeam).catch((err) => setError(err.message)), []);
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
      <PageHeader title="My team" text="Approve leave, review finished work and give tasks to the people who report to you." />
      <Notice>{error}</Notice>
      {!team && !error && <Loading what="your team" />}
      {team?.length === 0 && <Empty title="Nobody reports to you yet">An admin sets this in the Directory.</Empty>}
      {team?.map((p) => {
        const away = p.upcomingLeaves.find((l) => l.startDate <= todayText);
        const review = p.tasks.filter((t) => t.status === 'submitted');
        const open = p.tasks.filter((t) => t.status !== 'submitted');
        return (
          <section className="card person" key={p._id}>
            <header className="person-head">
              <Avatar name={p.name} size={44} />
              <div>
                <h2>{p.name}</h2>
                <div className="muted">{p.designation || 'No designation'}, {p.department || 'no department'}</div>
              </div>
              {away && <Badge value="pending" text={`On leave until ${away.endDate}`} />}
            </header>

            <div className="cols">
              <div>
                <h3>Leave</h3>
                <Balances balances={p.balances} />
                {p.pendingLeaves.map((l) => (
                  <div className="inset" key={l._id}>
                    <strong>Request:</strong> {label(l.type).toLowerCase()}, {days(l.days)}
                    <div className="muted">{range(l)}</div>
                    <p className="body">{l.reason}</p>
                    <div className="btn-row">
                      <button onClick={() => run(`/leaves/${l._id}/decision`, 'POST', { decision: 'approve' })}>Approve</button>
                      <button className="secondary" onClick={() => run(`/leaves/${l._id}/decision`, 'POST', { decision: 'reject' })}>Reject</button>
                    </div>
                  </div>
                ))}
                {p.upcomingLeaves.filter((l) => l !== away).map((l) => (
                  <div className="muted" key={l._id}>Approved leave: {range(l)}</div>
                ))}
              </div>

              <div>
                <h3>Work</h3>
                {review.map((t) => (
                  <div className="inset" key={t._id}>
                    <strong>Marked as done:</strong> {t.title}
                    {t.description && <p className="body">{t.description}</p>}
                    <label className="field">Note if you send it back
                      <input maxLength={300} value={notes[t._id] || ''} onChange={(e) => setNotes({ ...notes, [t._id]: e.target.value })} />
                    </label>
                    <div className="btn-row">
                      <button onClick={() => run(`/tasks/${t._id}/review`, 'POST', { decision: 'approve' })}>Approve work</button>
                      <button className="secondary" onClick={() => run(`/tasks/${t._id}/review`, 'POST', { decision: 'return', note: notes[t._id] })}>Send back</button>
                    </div>
                  </div>
                ))}
                {open.length === 0 && review.length === 0 && <p className="muted">No open tasks.</p>}
                {open.map((t) => (
                  <div key={t._id} className="task-line">
                    <span>{t.title}{t.dueDate && <span className={t.dueDate < todayText ? 'late' : 'muted'}> due {t.dueDate}</span>}</span>
                    <select aria-label={`Status of ${t.title}`} value={t.status} onChange={(e) => run(`/tasks/${t._id}`, 'PATCH', { status: e.target.value })}>
                      <option value="todo">To do</option>
                      <option value="in_progress">In progress</option>
                    </select>
                  </div>
                ))}
                <details className="assign">
                  <summary>Assign a task to {p.name}</summary>
                  <form onSubmit={(e) => assign(e, p)}>
                    <label className="field">Task<input name="title" required minLength={3} maxLength={140} /></label>
                    <label className="field">Details<textarea name="description" rows={2} maxLength={2000} /></label>
                    <label className="field narrow">Due date<input name="dueDate" type="date" min={todayText} /></label>
                    <div><button>Assign task</button></div>
                  </form>
                </details>
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
