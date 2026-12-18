import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { label } from '../format.js';

export default function MyWork() {
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(
    () => api('/tasks/mine').then(setTasks).catch((err) => setError(err.message)),
    []
  );
  useEffect(() => { load(); }, [load]);

  async function setStatus(task, status) {
    setError('');
    try {
      await api(`/tasks/${task._id}`, { method: 'PATCH', body: { status } });
    } catch (err) {
      setError(err.message);
    }
    await load();
  }

  return (
    <>
      <h1>My work</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!tasks && !error && <p className="muted">Loading tasks</p>}
      {tasks?.length === 0 && <p className="muted">Nothing assigned to you. Tasks from your manager appear here.</p>}
      {tasks?.map((t) => (
        <div className="panel" key={t._id}>
          <strong>{t.title}</strong>
          {t.dueDate && <span className="muted"> due {t.dueDate}</span>}
          {t.description && <p className="body">{t.description}</p>}
          <div className="muted">From {t.assignedBy?.name}</div>
          <label>Status
            <select value={t.status} onChange={(e) => setStatus(t, e.target.value)}>
              {['todo', 'in_progress', 'done'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </label>
        </div>
      ))}
    </>
  );
}
