import { getStoredToken } from './api.js';

/**
 * Session expiry helpers. The token itself is stored by `setAccessToken` /
 * `clearAccessToken` in `lib/api.js` (localStorage `devflow_token`), so every
 * feature shares one session.
 */

/** Read the `exp` claim (seconds) from a JWT without verifying it. Returns null if unreadable. */
export function getTokenExpiry(token) {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const { exp } = JSON.parse(json);
    return Number.isFinite(exp) ? exp : null;
  } catch {
    return null;
  }
}

/** True when the token has no readable expiry or its expiry is in the past (the server always sets `exp`). */
export function isTokenExpired(token, now = Date.now()) {
  const exp = getTokenExpiry(token);
  return exp === null || exp * 1000 <= now;
}

/**
 * Current session state: 'active', 'expired' or 'none'. It never modifies storage,
 * so it is safe to call during render (React StrictMode may run initializers twice).
 */
export function getSessionStatus({ now = Date.now(), storage } = {}) {
  const token = getStoredToken(storage);
  if (!token) return 'none';
  return isTokenExpired(token, now) ? 'expired' : 'active';
}
