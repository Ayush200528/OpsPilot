export const label = (value) => {
  const text = String(value).replaceAll('_', ' ');
  return text[0].toUpperCase() + text.slice(1);
};
export const when = (date) =>
  new Date(date).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
