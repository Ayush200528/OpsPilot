import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Avatar, Badge, Empty, Icon, Loading, PageHeader } from '../ui.jsx';
import { firstName, label, when } from '../format.js';

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

export default function Overview({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/tickets'), api('/tasks/mine'), api('/leaves/mine'), api('/team')])
      .then(([tickets, tasks, leave, team]) => setData({ tickets, tasks, leave, team }))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="notice" role="alert">{error}</p>;
  if (!data) return <Loading what="your overview" />;

  const { tickets, tasks, leave, team } = data;
  const staff = user.role !== 'requester';
  const todayText = new Date().toISOString().slice(0, 10);
  const live = tickets.filter((t) => ['open', 'in_progress'].includes(t.status));
  const unassigned = live.filter((t) => !t.assignee);
  const myOpen = tasks.filter((t) => ['todo', 'in_progress'].includes(t.status));
  const overdue = myOpen.filter((t) => t.dueDate && t.dueDate < todayText);
  const returned = myOpen.filter((t) => t.reviewNote);
  const toReview = team.flatMap((p) => p.tasks.filter((t) => t.status === 'submitted'));
  const toDecide = team.flatMap((p) => p.pendingLeaves);

  const attention = [
    staff && unassigned.length > 0 && {
      to: '/tickets', tone: unassigned.some((t) => ['high', 'urgent'].includes(t.priority)) ? 'danger' : 'warn',
      text: `${unassigned.length} open ${unassigned.length === 1 ? 'ticket has' : 'tickets have'} nobody assigned`,
    },
    !staff && live.length > 0 && { to: '/tickets', tone: 'info', text: `${live.length} of your tickets ${live.length === 1 ? 'is' : 'are'} still open` },
    toDecide.length > 0 && { to: '/team', tone: 'warn', text: `${toDecide.length} leave ${toDecide.length === 1 ? 'request needs' : 'requests need'} your decision` },
    toReview.length > 0 && { to: '/team', tone: 'warn', text: `${toReview.length} finished ${toReview.length === 1 ? 'task is' : 'tasks are'} waiting for your approval` },
    returned.length > 0 && { to: '/work', tone: 'danger', text: `${returned.length} ${returned.length === 1 ? 'task was' : 'tasks were'} sent back to you` },
    overdue.length > 0 && { to: '/work', tone: 'danger', text: `${overdue.length} of your ${overdue.length === 1 ? 'task is' : 'tasks are'} past the due date` },
    myOpen.length > overdue.length && { to: '/work', tone: 'info', text: `${myOpen.length - overdue.length} ${myOpen.length - overdue.length === 1 ? 'task is' : 'tasks are'} in progress or still to start` },
  ].filter(Boolean);

  return (
    <>
      <PageHeader title={`${greeting()}, ${firstName(user.name)}`} text="Here is what needs you today." />
      <div className="split">
        <section className="card">
          <h2>Needs your attention</h2>
          {attention.length === 0 && <Empty title="You are all caught up">New requests and tasks will appear here.</Empty>}
          <ul className="attention">
            {attention.map((item) => (
              <li key={item.text}>
                <Link to={item.to}>
                  <span className={`dot ${item.tone}`}><Icon name="alert" size={16} /></span>
                  {item.text}
                </Link>
              </li>
            ))}
          </ul>

          <h2 className="gap">Recent tickets</h2>
          {tickets.length === 0 && <Empty title="No tickets yet">Raise one from the Tickets page.</Empty>}
          <ul className="plain">
            {tickets.slice(0, 5).map((t) => (
              <li key={t._id} className="line">
                <Link to={`/tickets/${t._id}`}>{t.title}</Link>
                <span className="line-meta"><Badge value={t.status} /><span className="muted hide-sm">{when(t.createdAt)}</span></span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="stack">
          <section className="card">
            <h2>Your leave this year</h2>
            {Object.entries(leave.balances).map(([type, b]) => (
              <div className="meter" key={type}>
                <div className="meter-row"><span>{label(type)}</span><span className="muted">{b.left} of {b.allowed} days left</span></div>
                <div className="bar" role="img" aria-label={`${b.used} of ${b.allowed} ${type} days used`}>
                  <span style={{ width: `${Math.min(100, (b.used / b.allowed) * 100)}%` }} />
                </div>
              </div>
            ))}
            <Link className="text-link" to="/leave">Apply for leave</Link>
          </section>
          {team.length > 0 && (
            <section className="card">
              <h2>Your team</h2>
              <ul className="plain">
                {team.map((p) => (
                  <li key={p._id} className="person-line"><Avatar name={p.name} size={28} /> {p.name}</li>
                ))}
              </ul>
              <Link className="text-link" to="/team">Open team page</Link>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
