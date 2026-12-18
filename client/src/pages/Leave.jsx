import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { label } from '../format.js';

const range = (l) => (l.startDate === l.endDate ? l.startDate : `${l.startDate} to ${l.endDate}`);

export default function Leave() {
  const [mine, setMine] = useState(null);
  const [team, setTeam] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setMine(await api('/leaves/mine'));
      setTeam(await api('/leaves/team'));
    } catch (err) {
      setError(err.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(path, body) {
    setError('');
    try {
      await api(path, { method: 'POST', body });
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      await load();
      return false;
    }
  }

  async function apply(event) {
    event.preventDefault();
    const form = event.target;
    if (await run('/leaves', Object.fromEntries(new FormData(form)))) form.reset();
  }

  return (
    <>
      <h1>Leave</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!mine && !error && <p className="muted">Loading leave</p>}
      {mine && (
        <>
          <div className="balances">
            {Object.entries(mine.balances).map(([type, b]) => (
              <div className="panel" key={type}><strong>{b.left}</strong> {type} days left <span className="muted">of {b.allowed}</span></div>
            ))}
          </div>
          <form className="panel" onSubmit={apply}>
            <label>Type
              <select name="type">{Object.keys(mine.balances).map((t) => <option key={t} value={t}>{label(t)}</option>)}</select>
            </label>
            <label>From<input name="startDate" type="date" required /></label>
            <label>To<input name="endDate" type="date" required /></label>
            <label>Reason<textarea name="reason" required minLength={5} maxLength={500} rows={2} /></label>
            <p className="muted">Weekends are not counted. Your manager decides.</p>
            <button>Apply for leave</button>
          </form>
          <h2>My requests</h2>
          {mine.leaves.length === 0 && <p className="muted">No requests yet. Use the form above to apply.</p>}
          {mine.leaves.map((l) => (
            <div className="panel" key={l._id}>
              <strong>{label(l.type)}, {l.days} {l.days === 1 ? 'day' : 'days'}</strong> {range(l)}
              <div>{label(l.state)}{l.decidedBy && ` by ${l.decidedBy.name}`}</div>
              {l.note && <div className="muted">{l.note}</div>}
              {l.state === 'pending' && <button className="quiet" onClick={() => run(`/leaves/${l._id}/cancel`)}>Cancel request</button>}
            </div>
          ))}
        </>
      )}
      {team.length > 0 && (
        <>
          <h2>Waiting for your decision</h2>
          {team.map((l) => (
            <form className="panel" key={l._id} onSubmit={(e) => e.preventDefault()}>
              <strong>{l.employee?.name}</strong>: {label(l.type)}, {l.days} {l.days === 1 ? 'day' : 'days'}, {range(l)}
              <p className="body">{l.reason}</p>
              <button type="button" onClick={() => run(`/leaves/${l._id}/decision`, { decision: 'approve' })}>Approve</button>
              <button type="button" className="quiet" onClick={() => run(`/leaves/${l._id}/decision`, { decision: 'reject' })}>Reject</button>
            </form>
          ))}
        </>
      )}
    </>
  );
}
