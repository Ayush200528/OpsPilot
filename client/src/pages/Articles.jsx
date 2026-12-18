import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Empty, Loading, Notice, PageHeader } from '../ui.jsx';

export default function Articles() {
  const [articles, setArticles] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api('/articles').then(setArticles).catch((err) => setError(err.message)), []);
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
      <PageHeader title="Help articles" text="AI reply drafts use only what is written here." />
      <Notice>{error}</Notice>
      <div className="split">
        <section className="card">
          <h2>Articles</h2>
          {!articles && !error && <Loading what="articles" />}
          {articles?.length === 0 && <Empty title="No articles yet">Add the first one using the form.</Empty>}
          {articles?.map((a) => (
            <details className="article" key={a._id}>
              <summary>{a.title}</summary>
              <p className="body">{a.body}</p>
              <button className="ghost danger-text" onClick={() => remove(a)}>Delete article</button>
            </details>
          ))}
        </section>
        <form className="card form-card" onSubmit={add}>
          <h2>Add an article</h2>
          <label className="field">Title<input name="title" required minLength={5} maxLength={140} /></label>
          <label className="field">Steps<textarea name="body" required minLength={20} maxLength={5000} rows={7} /></label>
          <div><button disabled={busy}>{busy ? 'Saving' : 'Add article'}</button></div>
        </form>
      </div>
    </>
  );
}
