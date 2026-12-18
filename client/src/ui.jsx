import { label } from './format.js';

const ICONS = {
  home: 'M4 11 12 4l8 7v9H4z M10 20v-6h4v6',
  ticket: 'M3 8a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2.5a1.5 1.5 0 0 0 0 3V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2.5a1.5 1.5 0 0 0 0-3z M14 7v10',
  tasks: 'M9 4h6v3H9z M7 6H5v15h14V6h-2 M9 14l2 2 4-4',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  directory: 'M3 5h18v14H3z M12 9h6 M12 13h6 M6 9h3v4H6z',
  team: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5 M16 6a3 3 0 0 1 0 5 M17 15c2.2.4 4 1.8 4 5',
  book: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h10',
  shield: 'M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z M9 12l2 2 4-4',
  logout: 'M10 4H5v16h5 M15 8l4 4-4 4 M19 12H9',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  plus: 'M12 5v14 M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M20 20l-4-4',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
  back: 'M15 6l-6 6 6 6',
  alert: 'M12 4l9 16H3z M12 10v4 M12 17v.5',
};

export const Icon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icon">
    <path d={ICONS[name]} />
  </svg>
);

const TONES = ['#0d7a86', '#4f63a8', '#9a4f86', '#97601b', '#3f7d51', '#6f6150'];

export function Avatar({ name = '?', size = 32 }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) % TONES.length;
  return (
    <span className="avatar" aria-hidden="true" style={{ width: size, height: size, background: TONES[hash], fontSize: size * 0.38 }}>
      {initials}
    </span>
  );
}

const TONE = {
  open: 'info', in_progress: 'warn', resolved: 'ok', closed: 'neutral',
  todo: 'neutral', submitted: 'warn', done: 'ok',
  pending: 'warn', approved: 'ok', rejected: 'danger', cancelled: 'neutral',
  low: 'neutral', medium: 'info', high: 'warn', urgent: 'danger',
};

export const Badge = ({ value, text }) => (
  <span className={`badge ${TONE[value] || 'neutral'}`}>{text || label(value)}</span>
);

export const PageHeader = ({ title, text, children }) => (
  <header className="page-head">
    <div>
      <h1>{title}</h1>
      {text && <p className="muted">{text}</p>}
    </div>
    {children && <div className="page-actions">{children}</div>}
  </header>
);

export const Notice = ({ children }) => (children ? <p className="notice" role="alert">{children}</p> : null);

export const Empty = ({ title, children }) => (
  <div className="empty">
    <p><strong>{title}</strong></p>
    {children && <p className="muted">{children}</p>}
  </div>
);

export const Loading = ({ what }) => <p className="muted">Loading {what}</p>;

// A single bar split into coloured parts, with a text legend so colour is never the only cue.
export function StackedBar({ items, name }) {
  const total = items.reduce((n, i) => n + i.value, 0);
  return (
    <div>
      <div className="stacked" role="img" aria-label={`${name}: ${items.map((i) => `${i.value} ${i.text}`).join(', ')}`}>
        {total === 0 ? <span className="seg empty" /> : items.filter((i) => i.value).map((i) => (
          <span key={i.text} className={`seg ${i.tone}`} style={{ flexGrow: i.value }} />
        ))}
      </div>
      <ul className="legend">
        {items.map((i) => <li key={i.text}><span className={`swatch ${i.tone}`} /> {i.text} <strong>{i.value}</strong></li>)}
      </ul>
    </div>
  );
}

export const Facts = ({ items }) => (
  <dl className="facts">
    {items.map((f) => (
      <div key={f.text}><dd className={f.tone}>{f.value}</dd><dt>{f.text}</dt></div>
    ))}
  </dl>
);

export function LoadRow({ name, value, max, extra }) {
  return (
    <div className="load-row">
      <span className="load-name">{name}</span>
      <div className="bar" role="img" aria-label={`${value} open`}><span style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div>
      <span className="load-value">{value}</span>
      <span className="load-extra">{extra}</span>
    </div>
  );
}
