import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { getSession, setSession } from './api.js';
import Login from './pages/Login.jsx';
import Tickets from './pages/Tickets.jsx';
import Ticket from './pages/Ticket.jsx';
import Articles from './pages/Articles.jsx';
import './styles.css';

function App() {
  const [session, update] = useState(getSession);
  const signIn = (value) => { setSession(value); update(value); };

  if (!session) return <Login onSignIn={signIn} />;
  const { user } = session;

  return (
    <>
      <header>
        <Link to="/" className="brand">OpsPilot</Link>
        {user.role !== 'requester' && <Link to="/articles">Help articles</Link>}
        <span className="who">{user.name}, {user.role}</span>
        <button className="quiet" onClick={() => signIn(null)}>Sign out</button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Tickets user={user} />} />
          <Route path="/tickets/:id" element={<Ticket user={user} />} />
          {user.role !== 'requester' && <Route path="/articles" element={<Articles />} />}
          <Route path="*" element={<p>Page not found. <Link to="/">Go to tickets</Link></p>} />
        </Routes>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>
);
