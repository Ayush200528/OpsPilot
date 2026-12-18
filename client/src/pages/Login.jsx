import { useState } from 'react';
import { api } from '../api.js';
import { Notice } from '../ui.jsx';

export default function Login({ onSignIn }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = Object.fromEntries(new FormData(event.target));
      onSignIn(await api(isNew ? '/auth/register' : '/auth/login', { method: 'POST', body }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <section className="auth-side">
        <h1>OpsPilot</h1>
        <p>One desk for IT requests, leave and team work.</p>
        <ul>
          <li>AI suggests a priority and a reply. A person always decides.</li>
          <li>Tickets close only with the requester's code.</li>
          <li>Every change is recorded with who made it.</li>
        </ul>
      </section>
      <form className="auth-form" onSubmit={submit}>
        <h2>{isNew ? 'Create your account' : 'Sign in'}</h2>
        <p className="muted">{isNew ? 'New accounts can raise tickets and request leave.' : 'Use the email and password for your account.'}</p>
        {isNew && <label className="field">Full name<input name="name" required minLength={2} autoComplete="name" /></label>}
        <label className="field">Email<input name="email" type="email" required autoComplete="email" /></label>
        <label className="field">Password<input name="password" type="password" required minLength={8} autoComplete={isNew ? 'new-password' : 'current-password'} /></label>
        <Notice>{error}</Notice>
        <button disabled={busy}>{busy ? 'Please wait' : isNew ? 'Create account' : 'Sign in'}</button>
        <button type="button" className="ghost" onClick={() => { setNew(!isNew); setError(''); }}>
          {isNew ? 'I already have an account' : 'Create an account'}
        </button>
      </form>
    </div>
  );
}
