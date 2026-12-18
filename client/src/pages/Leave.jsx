import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge, Empty, Loading, Notice, PageHeader } from '../ui.jsx';
import { label } from '../format.js';

const range = (l) => (l.startDate === l.endDate ? l.startDate : `${l.startDate} to ${l.endDate}`);
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

export function Balances({ balances }) {
  return Object.entries(balances).map(([type, b]) => (
    <div className="meter" key={type}>
      <div className="meter-row"><span>{label(type)}</span><span className="muted">{b.left} of {b.allowed} days left</span></div>
      <div className="bar" role="img" aria-label={`${b.used} of ${b.allowed} ${type} days used`}>
        <span style={{ width: `${Math.min(100, (b.used / b.allowed) * 100)}%` }} />
      </div>
    </div>
  ));
}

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
      <PageHeader title="Leave" text="Request time off. Your manager decides." />
      <Notice>{error}</Notice>
      {!mine && !error && <Loading what="leave" />}
      {mine && (
        <div className="split">
          <div className="stack">
            {team.length > 0 && (
              <section className="card">
                <h2>Waiting for your decision</h2>
                {team.map((l) => (
                  <div className="proposal" key={l._id}>
                    <div>
                      <strong>{l.employee?.name}</strong>, {label(l.type).toLowerCase()}, {days(l.days)}
                      <div className="muted">{range(l)}</div>
                      <p className="body">{l.reason}</p>
                    </div>
                    <div className="btn-row">
                      <button onClick={() => run(`/leaves/${l._id}/decision`, { decision: 'approve' })}>Approve</button>
                      <button className="secondary" onClick={() => run(`/leaves/${l._id}/decision`, { decision: 'reject' })}>Reject</button>
                    </div>
                  </div>
                ))}
              </section>
            )}
            <section className="card">
              <h2>My requests</h2>
              {mine.leaves.length === 0 && <Empty title="No requests yet">Use the form to apply for leave.</Empty>}
              {mine.leaves.map((l) => (
                <div className="proposal" key={l._id}>
                  <div>
                    <strong>{label(l.type)}</strong>, {days(l.days)} <Badge value={l.state} />
                    <div className="muted">{range(l)}{l.decidedBy && `, decided by ${l.decidedBy.name}`}</div>
                    {l.note && <div className="muted">{l.note}</div>}
                  </div>
                  {l.state === 'pending' && <button className="ghost" onClick={() => run(`/leaves/${l._id}/cancel`)}>Cancel request</button>}
                </div>
              ))}
            </section>
          </div>
          <aside className="stack">
            <section className="card">
              <h2>Your balance this year</h2>
              <Balances balances={mine.balances} />
            </section>
            <form className="card form-card" onSubmit={apply}>
              <h2>Apply for leave</h2>
              <label className="field">Type
                <select name="type">{Object.keys(mine.balances).map((t) => <option key={t} value={t}>{label(t)}</option>)}</select>
              </label>
              <div className="two">
                <label className="field">From<input name="startDate" type="date" required /></label>
                <label className="field">To<input name="endDate" type="date" required /></label>
              </div>
              <label className="field">Reason<textarea name="reason" required minLength={5} maxLength={500} rows={2} /></label>
              <p className="muted">Weekends are not counted.</p>
              <div><button>Send request</button></div>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
