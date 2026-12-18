import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Avatar, Badge, Empty, Loading, Notice, PageHeader } from '../ui.jsx';

export default function MyWork() {
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState('');
  const todayText = new Date().toISOString().slice(0, 10);

  const load = useCallback(() => api('/tasks/mine').then(setTasks).catch((err) => setError(err.message)), []);
  useEffect(() => { load(); }, [load]);

  async function act(path, method, body) {
    setError('');
    try {
      await api(path, { method, body });
    } catch (err) {
      setError(err.message);
    }
    await load();
  }

  const group = (states) => tasks.filter((t) => states.includes(t.status));
  const sections = tasks && [
    ['To do and in progress', group(['todo', 'in_progress'])],
    ['Waiting for approval', group(['submitted'])],
    ['Done', group(['done'])],
  ];

  return (
    <>
      <PageHeader title="My work" text="Tasks your manager gave you. Mark one as done and your manager approves it." />
      <Notice>{error}</Notice>
      {!tasks && !error && <Loading what="tasks" />}
      {tasks?.length === 0 && <Empty title="Nothing assigned to you">Tasks from your manager will appear here.</Empty>}
      {sections?.filter(([, list]) => list.length).map(([title, list]) => (
        <section className="card" key={title}>
          <h2>{title}</h2>
          {list.map((t) => (
            <div className="task-row" key={t._id}>
              <div>
                <strong>{t.title}</strong>
                {t.dueDate && <span className={t.dueDate < todayText && t.status !== 'done' ? 'late' : 'muted'}> due {t.dueDate}</span>}
                {t.description && <p className="body muted">{t.description}</p>}
                <div className="person-line muted"><Avatar name={t.assignedBy?.name} size={20} /> Assigned by {t.assignedBy?.name}</div>
                {t.reviewNote && t.status === 'in_progress' && <p className="late">Sent back: {t.reviewNote}</p>}
                {t.status === 'done' && t.reviewedBy && <div className="muted">Approved by {t.reviewedBy.name}</div>}
              </div>
              {['todo', 'in_progress'].includes(t.status) ? (
                <div className="btn-row">
                  <select aria-label={`Status of ${t.title}`} value={t.status} onChange={(e) => act(`/tasks/${t._id}`, 'PATCH', { status: e.target.value })}>
                    <option value="todo">To do</option>
                    <option value="in_progress">In progress</option>
                  </select>
                  <button onClick={() => act(`/tasks/${t._id}/submit`, 'POST')}>Mark as done</button>
                </div>
              ) : <Badge value={t.status} text={t.status === 'submitted' ? 'Waiting for approval' : undefined} />}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
