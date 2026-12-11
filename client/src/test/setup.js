import { afterEach, expect } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';

expect.extend(matchers);

// Node 25+ ships its own `localStorage` global, which is undefined unless Node is
// started with --localstorage-file, and it hides jsdom's. Fall back to an in-memory
// Storage so tests behave like the browser on every Node version.
function createMemoryStorage() {
  const data = new Map();
  return {
    get length() { return data.size; },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => (data.has(String(key)) ? data.get(String(key)) : null),
    setItem: (key, value) => { data.set(String(key), String(value)); },
    removeItem: (key) => { data.delete(String(key)); },
    clear: () => { data.clear(); },
  };
}
for (const name of ['localStorage', 'sessionStorage']) {
  let usable = false;
  try { usable = Boolean(globalThis[name]); } catch { usable = false; }
  if (!usable) Object.defineProperty(globalThis, name, { value: createMemoryStorage(), configurable: true, writable: true });
}

// Auth tests store a session token; start every test signed out.
afterEach(() => {
  globalThis.localStorage?.clear();
  globalThis.sessionStorage?.clear();
});
