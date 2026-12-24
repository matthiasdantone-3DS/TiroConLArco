import { get, set, setCurrentUser, clearCurrentUser } from './storage.js';

function bufToB64(buf){ return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function b64ToBuf(b64){
  const s = atob(b64);
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a.buffer;
}

async function hashPassword(password, saltBytes) {
  const enc = new TextEncoder();
  const salt = saltBytes ? new Uint8Array(saltBytes) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial, 256
  );
  return { salt: bufToB64(salt.buffer), hash: bufToB64(bits) };
}

export async function register(username, password) {
  username = (username || '').trim();
  if (!username) throw new Error('Inserisci un username.');
  if (!password) throw new Error('Inserisci una password.');
  if (password.length < 6) throw new Error('La password deve avere almeno 6 caratteri.');
  const users = get('users', []);
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    throw new Error('Username gia in uso.');
  }
  const { salt, hash } = await hashPassword(password);
  users.push({ username, salt, hash, createdAt: new Date().toISOString() });
  set('users', users);
  setCurrentUser(username);
  return username;
}

export async function login(username, password) {
  const users = get('users', []);
  const u = users.find(x => x.username.toLowerCase() === (username || '').trim().toLowerCase());
  if (!u) throw new Error('Utente non trovato.');
  const { hash } = await hashPassword(password, b64ToBuf(u.salt));
  if (hash !== u.hash) throw new Error('Password errata.');
  setCurrentUser(u.username);
  return u.username;
}

export function logout() { clearCurrentUser(); }

export function userList() { return get('users', []).map(u => u.username); }
