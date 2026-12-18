import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Avatar, Badge, Empty, Facts, Icon, LoadRow, Loading, PageHeader, StackedBar } from '../ui.jsx';
import { firstName, label, when } from '../format.js';
import { Balances } from './Leave.jsx';

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const range = (l) => (l.startDate === l.endDate ? l.startDate : `${l.startDate} to ${l.endDate}`);

function MyDashboard({ user, data }) {
  const { me, team, desk } = data;
  const open = (me.tickets.open || 0) + (me.tickets.in_progress || 0);
  const t = me.tasks;
  const workingTasks = t.todo + t.in_progress;

  const attention = [
    user.role === 'it_manager' && desk?.unassigned > 0 && { to: '/tickets', tone: 'danger', text: `${plural(desk.unassigned, 'open ticket is', 'open tickets are')} waiting to be assigned` },
    me.assignedOpen > 0 && { to: '/tickets', tone: 'warn', text: `${plural(me.assignedOpen, 'ticket assigned to you is', 'tickets assigned to you are')} still open` },
    open > 0 && { to: '/tickets', tone: 'info', text: `${plural(open, 'ticket you raised is', 'tickets you raised are')} still open` },
    team?.pendingLeaves > 0 && { to: '/team', tone: 'warn', text: `${plural(team.pendingLeaves, 'leave request needs', 'leave requests need')} your decision` },
    team?.toReview > 0 && { to: '/team', tone: 'warn', text: `${plural(team.toReview, 'finished task is', 'finished tasks are')} waiting for your approval` },
    t.returned > 0 && { to: '/work', tone: 'danger', text: `${plural(t.returned, 'task was', 'tasks were')} sent back to you` },
    t.overdue > 0 && { to: '/work', tone: 'danger', text: `${plural(t.overdue, 'task is', 'tasks are')} past the due date` },
    workingTasks > t.overdue && { to: '/work', tone: 'info', text: `${plural(workingTasks - t.overdue, 'task is', 'tasks are')} in progress or still to start` },
  ].filter(Boolean);

  return (
    <div className="split">
      <div className="stack">
        <section className="card">
          <h2>Needs your attention</h2>
          {attention.length === 0 && <Empty title="You are all caught up">New requests and tasks will appear here.</Empty>}
          <ul className="attention">
            {attention.map((item) => (
              <li key={item.text}>
                <Link to={item.to}><span className={`dot ${item.tone}`}><Icon name="alert" size={16} /></span>{item.text}</Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2>Recent tickets</h2>
          {me.recent.length === 0 && <Empty title="No tickets yet">Raise one from the Tickets page.</Empty>}
          <ul className="plain">
            {me.recent.map((r) => (
              <li key={r._id} className="line">
                <Link to={`/tickets/${r._id}`}>{r.title}</Link>
                <span className="line-meta"><Badge value={r.status} /><span className="muted hide-sm">{when(r.createdAt)}</span></span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <aside className="stack">
        <section className="card">
          <h2>Tickets you raised</h2>
          <StackedBar name="Tickets you raised" items={[
            { text: 'Open', value: me.tickets.open || 0, tone: 'info' },
            { text: 'In progress', value: me.tickets.in_progress || 0, tone: 'warn' },
            { text: 'Resolved', value: (me.tickets.resolved || 0) + (me.tickets.closed || 0), tone: 'ok' },
          ]} />
        </section>
        <section className="card">
          <h2>My tasks</h2>
          <StackedBar name="My tasks" items={[
            { text: 'To do', value: t.todo, tone: 'neutral' },
            { text: 'In progress', value: t.in_progress, tone: 'info' },
            { text: 'Waiting for approval', value: t.submitted, tone: 'warn' },
            { text: 'Done', value: t.done, tone: 'ok' },
          ]} />
          {t.overdue > 0 && <p className="late">{plural(t.overdue, 'task is', 'tasks are')} overdue.</p>}
          <Link className="text-link" to="/work">Open my work</Link>
        </section>
        <section className="card">
          <h2>My leave</h2>
          <Balances balances={me.balances} />
          {me.upcomingLeave.map((l) => <p key={l._id} className="muted">Approved: {range(l)}</p>)}
          {me.pendingLeaves > 0 && <p className="muted">{plural(me.pendingLeaves, 'request is', 'requests are')} waiting for your manager.</p>}
          <Link className="text-link" to="/leave">Apply for leave</Link>
        </section>
      </aside>
    </div>
  );
}

function TeamDashboard({ team }) {
  const max = Math.max(1, ...team.members.map((m) => m.open));
  return (
    <div className="stack">
      <section className="card">
        <Facts items={[
          { text: 'People in your team', value: team.size },
          { text: 'On leave today', value: team.onLeaveToday.length },
          { text: 'Leave to decide', value: team.pendingLeaves, tone: team.pendingLeaves ? 'warn' : '' },
          { text: 'Work to approve', value: team.toReview, tone: team.toReview ? 'warn' : '' },
          { text: 'Tasks overdue', value: team.overdue, tone: team.overdue ? 'danger' : '' },
        ]} />
      </section>
      <div className="split">
        <section className="card">
          <h2>Workload</h2>
          <p className="muted">Open tasks for each person. Tasks waiting for your approval are counted separately.</p>
          {team.members.map((m) => (
            <LoadRow key={m._id} name={m.name} value={m.open} max={max} extra={
              <>
                {m.onLeaveUntil && <Badge value="pending" text={`On leave until ${m.onLeaveUntil}`} />}
                {m.overdue > 0 && <Badge value="urgent" text={`${m.overdue} overdue`} />}
                {m.submitted > 0 && <Badge value="submitted" text={`${m.submitted} to approve`} />}
              </>
            } />
          ))}
          <Link className="text-link" to="/team">Open team page</Link>
        </section>
        <section className="card">
          <h2>Away in the next 30 days</h2>
          {team.leaveAhead.length === 0 && <Empty title="No approved leave coming up" />}
          <ul className="plain">
            {team.leaveAhead.map((l) => (
              <li key={l._id} className="line"><span className="person-line"><Avatar name={l.name} size={26} /> {l.name}</span><span className="muted">{range(l)}</span></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function DeskDashboard({ user, desk, mine }) {
  const s = desk.byStatus;
  const p = desk.byPriority;
  const sees = desk.workload.length > 0 || user.role === 'it_manager' || user.role === 'admin';
  const max = Math.max(1, ...desk.workload.map((w) => w.open));
  return (
    <div className="stack">
      <section className="card">
        <Facts items={[
          { text: 'Waiting to be assigned', value: desk.unassigned, tone: desk.unassigned ? 'warn' : '' },
          { text: 'Open', value: s.open || 0 },
          { text: 'In progress', value: s.in_progress || 0 },
          { text: 'Urgent or high', value: (p.urgent || 0) + (p.high || 0), tone: (p.urgent || 0) ? 'danger' : '' },
          { text: 'Assigned to you', value: mine },
        ]} />
      </section>
      <div className="split">
        <div className="stack">
          <section className="card">
            <h2>All tickets by status</h2>
            <StackedBar name="Tickets by status" items={[
              { text: 'Open', value: s.open || 0, tone: 'info' },
              { text: 'In progress', value: s.in_progress || 0, tone: 'warn' },
              { text: 'Resolved', value: s.resolved || 0, tone: 'ok' },
              { text: 'Closed', value: s.closed || 0, tone: 'neutral' },
            ]} />
          </section>
          <section className="card">
            <h2>Live tickets by priority</h2>
            <StackedBar name="Live tickets by priority" items={[
              { text: 'Urgent', value: p.urgent || 0, tone: 'danger' },
              { text: 'High', value: p.high || 0, tone: 'warn' },
              { text: 'Medium', value: p.medium || 0, tone: 'info' },
              { text: 'Low', value: p.low || 0, tone: 'neutral' },
            ]} />
          </section>
        </div>
        <section className="card">
          <h2>IT support workload</h2>
          {!sees && <p className="muted">The IT support manager sees everyone's workload and assigns tickets.</p>}
          {sees && desk.workload.length === 0 && <Empty title="No IT support members yet">An admin can set this role on the Users page.</Empty>}
          {desk.workload.map((w) => <LoadRow key={w._id} name={w.name} value={w.open} max={max} />)}
          <p className="muted">Open tickets for each member. Only the IT support manager assigns tickets.</p>
          <Link className="text-link" to="/tickets">Open tickets</Link>
        </section>
      </div>
    </div>
  );
}

export default function Overview({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('me');

  useEffect(() => {
    api('/dashboard').then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="notice" role="alert">{error}</p>;
  if (!data) return <Loading what="your dashboard" />;

  const tabs = [
    ['me', 'My dashboard'],
    data.team && ['team', 'My team'],
    data.desk && ['desk', 'IT desk'],
  ].filter(Boolean);

  return (
    <>
      <PageHeader title={`${greeting()}, ${firstName(user.name)}`} text="Here is where things stand." />
      {tabs.length > 1 && (
        <div className="tabs" role="tablist">
          {tabs.map(([key, text]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{text}</button>
          ))}
        </div>
      )}
      {tab === 'me' && <MyDashboard user={user} data={data} />}
      {tab === 'team' && data.team && <TeamDashboard team={data.team} />}
      {tab === 'desk' && data.desk && <DeskDashboard user={user} desk={data.desk} mine={data.me.assignedOpen} />}
    </>
  );
}
