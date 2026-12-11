const DEFAULT_API_BASE_URL = '/api/v1';

export function resolveApiBaseUrl(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return DEFAULT_API_BASE_URL;
  return raw.replace(/\/+$/, '');
}

// Relative by default so the app works behind the Vite proxy or any reverse
// proxy. Deployments can override it with VITE_API_URL.
export const API_BASE_URL = resolveApiBaseUrl(import.meta.env?.VITE_API_URL);

export class ApiError extends Error {
  constructor(message, { status = 0, code, details, errors, cause, sessionExpired = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.errors = errors;
    this.sessionExpired = sessionExpired;
    if (cause) this.cause = cause;
  }
}

export function getStoredToken(storage) {
  try {
    const tokenStorage = storage ?? globalThis.localStorage;
    return tokenStorage?.getItem('devflow_token') || null;
  } catch {
    return null;
  }
}

export async function apiRequest(path, {
  method = 'GET',
  body,
  token,
  headers = {},
  signal,
  fetchImpl = globalThis.fetch,
} = {}) {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const authToken = token === undefined ? getStoredToken() : token;
  const requestHeaders = { Accept: 'application/json', ...headers };
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  if (body !== undefined && !isFormData) requestHeaders['Content-Type'] = 'application/json';
  if (authToken) requestHeaders.Authorization = `Bearer ${authToken}`;

  let response;
  try {
    response = await fetchImpl(url, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : (isFormData ? body : JSON.stringify(body)),
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('Unable to reach the server. Check your connection and try again.', { cause: error });
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    // The stored session was rejected (expired, revoked or deactivated): sign out
    // so the stale token is not sent again, and let the UI send the user to sign in.
    const sessionExpired = response.status === 401 && token === undefined && Boolean(authToken);
    if (sessionExpired) clearAccessToken();
    throw new ApiError(payload?.message || `Request failed with status ${response.status}.`, {
      status: response.status,
      code: payload?.code,
      details: payload?.details,
      errors: payload?.errors,
      sessionExpired,
    });
  }

  return payload;
}

export function setAccessToken(token) {
  try { globalThis.localStorage?.setItem('devflow_token', token); } catch { /* storage may be unavailable */ }
}
export function clearAccessToken() {
  try { globalThis.localStorage?.removeItem('devflow_token'); } catch { /* storage may be unavailable */ }
}
export async function authRequest(path, body) {
  const response = await apiRequest(path, { method: 'POST', body, token: null });
  if (response?.success !== true) throw new Error(response?.message || 'Authentication failed');
  return response.data;
}
export const registerAccount = (body) => authRequest('/auth/register', body);
export const loginAccount = (body) => authRequest('/auth/login', body);
