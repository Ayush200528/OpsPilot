import { useState } from 'react';
import { api } from '../api.js';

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
    <form className="login" onSubmit={submit}>
      <h1>OpsPilot</h1>
      <p>{isNew ? 'Create an account to raise a ticket.' : 'Sign in to your service desk.'}</p>
      {isNew && <label>Name<input name="name" required minLength={2} autoComplete="name" /></label>}
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password<input name="password" type="password" required minLength={8} autoComplete={isNew ? 'new-password' : 'current-password'} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{isNew ? 'Create account' : 'Sign in'}</button>
      <button type="button" className="quiet" onClick={() => { setNew(!isNew); setError(''); }}>
        {isNew ? 'I already have an account' : 'Create an account'}
      </button>
    </form>
  );
}
