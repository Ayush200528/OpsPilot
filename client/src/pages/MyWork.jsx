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

  async function act(path, method, body) {
    setError('');
    try {
      await api(path, { method, body });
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
          {t.reviewNote && t.status === 'in_progress' && <p className="error">Sent back: {t.reviewNote}</p>}
          {['todo', 'in_progress'].includes(t.status) && (
            <>
              <label>Status
                <select value={t.status} onChange={(e) => act(`/tasks/${t._id}`, 'PATCH', { status: e.target.value })}>
                  <option value="todo">To do</option>
                  <option value="in_progress">In progress</option>
                </select>
              </label>
              <button onClick={() => act(`/tasks/${t._id}/submit`, 'POST')}>Mark as done</button>
            </>
          )}
          {t.status === 'submitted' && <p>Waiting for {t.assignedBy?.name} to approve.</p>}
          {t.status === 'done' && <p>Approved{t.reviewedBy && ` by ${t.reviewedBy.name}`}.</p>}
        </div>
      ))}
    </>
  );
}
