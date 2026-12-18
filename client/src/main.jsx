import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, NavLink, useLocation } from 'react-router-dom';
import { api, getSession, setSession } from './api.js';
import { label } from './format.js';
import { Avatar, Icon } from './ui.jsx';
import Login from './pages/Login.jsx';
import Overview from './pages/Overview.jsx';
import Tickets from './pages/Tickets.jsx';
import Ticket from './pages/Ticket.jsx';
import Articles from './pages/Articles.jsx';
import Users from './pages/Users.jsx';
import Directory from './pages/Directory.jsx';
import Leave from './pages/Leave.jsx';
import Team from './pages/Team.jsx';
import MyWork from './pages/MyWork.jsx';
import './styles.css';

const Logo = () => (
  <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
    <rect width="28" height="28" rx="7" fill="#0d7a86" />
    <path d="M7 15.5 21 7l-4 14-3.5-5.5z" fill="#fff" />
  </svg>
);

function Shell({ user, hasTeam, signOut, children }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  const staff = user.role !== 'requester';
  const groups = [
    {
      items: [
        { to: '/', text: 'Overview', icon: 'home', end: true },
        { to: '/tickets', text: 'Tickets', icon: 'ticket' },
        { to: '/work', text: 'My work', icon: 'tasks' },
        { to: '/leave', text: 'Leave', icon: 'calendar' },
        { to: '/directory', text: 'Directory', icon: 'directory' },
      ],
    },
    {
      title: 'Manage',
      items: [
        hasTeam && { to: '/team', text: 'My team', icon: 'team' },
        staff && { to: '/articles', text: 'Help articles', icon: 'book' },
        user.role === 'admin' && { to: '/users', text: 'Users', icon: 'shield' },
      ].filter(Boolean),
    },
  ].filter((g) => g.items.length);

  return (
    <div className="shell">
      <div className="topbar">
        <button className="icon-button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="menu" size={22} />
        </button>
        <Link to="/" className="brand"><Logo /> OpsPilot</Link>
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Link to="/" className="brand"><Logo /> OpsPilot</Link>
        <nav aria-label="Main">
          {groups.map((g, i) => (
            <div className="nav-group" key={i}>
              {g.title && <div className="nav-title">{g.title}</div>}
              {g.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end}>
                  <Icon name={item.icon} /> {item.text}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="me">
          <Avatar name={user.name} size={34} />
          <div className="me-text">
            <strong>{user.name}</strong>
            <span>{label(user.role)}</span>
          </div>
          <button className="icon-button" aria-label="Sign out" title="Sign out" onClick={signOut}>
            <Icon name="logout" />
          </button>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

function App() {
  const [session, update] = useState(getSession);
  const [hasTeam, setHasTeam] = useState(false);
  const signIn = (value) => { setSession(value); update(value); };

  // Pick up a role change made since this person signed in.
  useEffect(() => {
    const saved = getSession();
    if (saved) api('/auth/me').then((user) => signIn({ ...saved, user })).catch(() => {});
  }, []);

  useEffect(() => {
    if (session) api('/team').then((t) => setHasTeam(t.length > 0)).catch(() => {});
  }, [session]);

  if (!session) return <Login onSignIn={signIn} />;
  const { user } = session;

  return (
    <Shell user={user} hasTeam={hasTeam} signOut={() => signIn(null)}>
      <Routes>
        <Route path="/" element={<Overview user={user} />} />
        <Route path="/tickets" element={<Tickets user={user} />} />
        <Route path="/tickets/:id" element={<Ticket user={user} />} />
        <Route path="/work" element={<MyWork />} />
        <Route path="/leave" element={<Leave />} />
        <Route path="/directory" element={<Directory me={user} />} />
        {hasTeam && <Route path="/team" element={<Team />} />}
        {user.role !== 'requester' && <Route path="/articles" element={<Articles />} />}
        {user.role === 'admin' && <Route path="/users" element={<Users me={user} />} />}
        <Route path="*" element={<p>That page does not exist. <Link to="/">Go to the overview</Link></p>} />
      </Routes>
    </Shell>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>
);
