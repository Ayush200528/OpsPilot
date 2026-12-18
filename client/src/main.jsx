import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { api, getSession, setSession } from './api.js';
import Login from './pages/Login.jsx';
import Tickets from './pages/Tickets.jsx';
import Ticket from './pages/Ticket.jsx';
import Articles from './pages/Articles.jsx';
import Users from './pages/Users.jsx';
import Directory from './pages/Directory.jsx';
import Leave from './pages/Leave.jsx';
import './styles.css';

function App() {
  const [session, update] = useState(getSession);
  const signIn = (value) => { setSession(value); update(value); };

  // Pick up a role change made since this person signed in.
  useEffect(() => {
    const saved = getSession();
    if (saved) api('/auth/me').then((user) => signIn({ ...saved, user })).catch(() => {});
  }, []);

  if (!session) return <Login onSignIn={signIn} />;
  const { user } = session;

  return (
    <>
      <header>
        <Link to="/" className="brand">OpsPilot</Link>
        <Link to="/directory">Directory</Link>
        <Link to="/leave">Leave</Link>
        {user.role !== 'requester' && <Link to="/articles">Help articles</Link>}
        {user.role === 'admin' && <Link to="/users">Users</Link>}
        <span className="who">{user.name}, {user.role}</span>
        <button className="quiet" onClick={() => signIn(null)}>Sign out</button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Tickets user={user} />} />
          <Route path="/tickets/:id" element={<Ticket user={user} />} />
          {user.role !== 'requester' && <Route path="/articles" element={<Articles />} />}
          {user.role === 'admin' && <Route path="/users" element={<Users me={user} />} />}
          <Route path="/leave" element={<Leave />} />
          <Route path="/directory" element={<Directory me={user} />} />
          <Route path="*" element={<p>Page not found. <Link to="/">Go to tickets</Link></p>} />
        </Routes>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>
);
