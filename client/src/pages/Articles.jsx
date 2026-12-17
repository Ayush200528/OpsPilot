import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Articles() {
  const [articles, setArticles] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => api('/articles').then(setArticles).catch((err) => setError(err.message)),
    []
  );
  useEffect(() => { load(); }, [load]);

  async function add(event) {
    event.preventDefault();
    const form = event.target;
    setError('');
    setBusy(true);
    try {
      await api('/articles', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      form.reset();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(article) {
    if (!confirm(`Delete "${article.title}"?`)) return;
    try {
      await api(`/articles/${article._id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Help articles</h1>
      <p className="muted">AI reply drafts use only what is written here.</p>
      <form className="panel" onSubmit={add}>
        <label>Title<input name="title" required minLength={5} maxLength={140} /></label>
        <label>Steps<textarea name="body" required minLength={20} maxLength={5000} rows={5} /></label>
        <button disabled={busy}>{busy ? 'Saving' : 'Add article'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {articles?.length === 0 && <p className="muted">No articles yet. Add one above.</p>}
      {articles?.map((a) => (
        <details className="panel" key={a._id}>
          <summary>{a.title}</summary>
          <p className="body">{a.body}</p>
          <button className="quiet" onClick={() => remove(a)}>Delete article</button>
        </details>
      ))}
    </>
  );
}
