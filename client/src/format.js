const NAMES = {
  todo: 'To do',
  in_progress: 'In progress',
  agent: 'IT support member',
  it_manager: 'IT support manager',
};

export const label = (value) => {
  if (NAMES[value]) return NAMES[value];
  const text = String(value).replaceAll('_', ' ');
  return text[0].toUpperCase() + text.slice(1);
};

export const when = (date) =>
  new Date(date).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const firstName = (name = '') => name.split(' ')[0];
