// A tiny "database" kept in the browser's localStorage.
// Everything goes through api.js, so this file can be swapped for a real
// backend later without touching the pages.

import { buildSeed, upgradeSeed } from './seed.js';

const DB_KEY = 'deskora_db_v2';
const SESSION_KEY = 'deskora_session';

const listeners = new Set();

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function readDb() {
  const raw = localStorage.getItem(DB_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function writeDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  notify();
}

/** Read, change and save the database in one step. */
export function mutate(fn) {
  const db = readDb();
  const result = fn(db);
  writeDb(db);
  return result;
}

export async function ensureDb() {
  const db = readDb();
  if (!db) return writeDb(await buildSeed());
  const before = JSON.stringify(db);
  await upgradeSeed(db);
  if (JSON.stringify(db) !== before) writeDb(db);
}

export async function resetDb() {
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(SESSION_KEY);
  await ensureDb();
}

export function getSessionUserId() {
  return localStorage.getItem(SESSION_KEY);
}

export function setSessionUserId(id) {
  if (id) localStorage.setItem(SESSION_KEY, id);
  else localStorage.removeItem(SESSION_KEY);
  notify();
}

/** Subscribe to any data change. Returns an unsubscribe function. */
export function onDbChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn());
}

// Changes made in another browser tab.
window.addEventListener('storage', (e) => {
  if (e.key === DB_KEY || e.key === SESSION_KEY) notify();
});

/** SHA-256 password hash. Falls back to a simple hash where Web Crypto is missing (plain http). */
export async function hashPassword(password) {
  const input = `deskora:${password}`;
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `fnv_${h.toString(16)}`;
}
