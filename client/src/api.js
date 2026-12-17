const KEY = 'opspilot.session';

export const getSession = () => JSON.parse(sessionStorage.getItem(KEY) || 'null');
export const setSession = (value) =>
  value ? sessionStorage.setItem(KEY, JSON.stringify(value)) : sessionStorage.removeItem(KEY);

export async function api(path, { method = 'GET', body } = {}) {
  const token = getSession()?.token;
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    setSession(null);
    location.assign('/');
  }
  if (!res.ok) throw new Error(data.error || 'Could not reach the server. Try again.');
  return data;
}
