const PREFIX = 'tcl_';
export function get(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (e) { return fallback; }
}
export function set(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
}
export function remove(key) { localStorage.removeItem(PREFIX + key); }
export function currentUser() { return get('current_user', null); }
export function setCurrentUser(u) { set('current_user', u); }
export function clearCurrentUser() { remove('current_user'); }
export function sessions() { return get('sessions', []); }
export function setSessions(s) { set('sessions', s); }
export function users() { return get('users', []); }
export function setUsers(u) { set('users', u); }
