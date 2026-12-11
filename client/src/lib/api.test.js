import { describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, getStoredToken, resolveApiBaseUrl } from './api.js';

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return { ok, status, json: async () => body };
}

describe('resolveApiBaseUrl', () => {
  it('defaults to the versioned relative API path and trims trailing slashes', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('/api/v1');
    expect(resolveApiBaseUrl('  ')).toBe('/api/v1');
    expect(resolveApiBaseUrl('https://api.example.com/api/v1/')).toBe('https://api.example.com/api/v1');
  });
});

describe('getStoredToken', () => {
  it('reads the token defensively', () => {
    expect(getStoredToken({ getItem: () => 'abc' })).toBe('abc');
    expect(getStoredToken({ getItem: () => null })).toBeNull();
    expect(getStoredToken({ getItem: () => { throw new Error('blocked'); } })).toBeNull();
  });
});

describe('apiRequest', () => {
  it('calls the shared base URL with JSON, auth and a versioned path', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ success: true, data: { ok: 1 } }));

    const result = await apiRequest('/projects/p1/imports/preview', {
      method: 'POST',
      body: { csvText: 'Title\nTask\n', mapping: { title: 'Title' } },
      token: 'token-1',
      fetchImpl,
    });

    expect(result).toEqual({ success: true, data: { ok: 1 } });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('/api/v1/projects/p1/imports/preview');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: 'Bearer token-1',
    });
    expect(init.body).toBe(JSON.stringify({ csvText: 'Title\nTask\n', mapping: { title: 'Title' } }));
  });

  it('turns structured API errors into ApiError instances', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(
      {
        success: false,
        code: 'INVALID_MAPPING',
        message: 'Column mapping needs attention.',
        details: { errors: [{ field: 'title', message: 'Map a column.' }] },
      },
      { ok: false, status: 400 }
    ));

    await expect(apiRequest('/x', { fetchImpl })).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'INVALID_MAPPING',
      message: 'Column mapping needs attention.',
      details: { errors: [{ field: 'title', message: 'Map a column.' }] },
    });
  });

  it('wraps network failures with a retryable message', async () => {
    const fetchImpl = vi.fn(async () => { throw new TypeError('Failed to fetch'); });

    await expect(apiRequest('/x', { fetchImpl })).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      message: expect.stringMatching(/Unable to reach the server/),
    });
  });

  it('exposes ApiError for callers', () => {
    expect(new ApiError('boom', { status: 500 })).toBeInstanceOf(Error);
  });
});


it('preserves FormData bodies and lets the browser set the multipart boundary', async () => {
  const form = new FormData();
  form.append('file', new Blob(['file bytes'], { type: 'text/plain' }), 'note.txt');
  const fetchImpl = vi.fn(async () => jsonResponse({ success: true, data: { id: 'attachment-1' } }));

  await apiRequest('/tasks/task-1/attachments', { method: 'POST', body: form, fetchImpl, token: 'token-1' });

  const [, init] = fetchImpl.mock.calls[0];
  expect(init.body).toBe(form);
  expect(init.headers).not.toHaveProperty('Content-Type');
  expect(init.headers.Authorization).toBe('Bearer token-1');
});

describe('session expiry', () => {
  it('logs out when the server rejects the stored token (401)', async () => {
    window.localStorage.setItem('devflow_token', 'stale-token');
    const fetchImpl = vi.fn(async () => jsonResponse(
      { success: false, code: 'UNAUTHENTICATED', message: 'Invalid or expired authentication token' },
      { ok: false, status: 401 }
    ));

    const error = await apiRequest('/projects', { fetchImpl }).catch((e) => e);

    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer stale-token');
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED', sessionExpired: true });
    expect(window.localStorage.getItem('devflow_token')).toBeNull();
  });

  it('keeps the session for a 401 on a request that did not use it', async () => {
    window.localStorage.setItem('devflow_token', 'good-token');
    const fetchImpl = vi.fn(async () => jsonResponse({ success: false, message: 'Invalid email or password' }, { ok: false, status: 401 }));

    const error = await apiRequest('/auth/login', { method: 'POST', body: {}, token: null, fetchImpl }).catch((e) => e);

    expect(fetchImpl.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
    expect(error).toMatchObject({ status: 401, sessionExpired: false });
    expect(window.localStorage.getItem('devflow_token')).toBe('good-token');
  });

  it('does not log out on other errors', async () => {
    window.localStorage.setItem('devflow_token', 'good-token');
    const fetchImpl = vi.fn(async () => jsonResponse({ success: false, message: 'Forbidden' }, { ok: false, status: 403 }));
    await apiRequest('/projects', { fetchImpl }).catch(() => {});
    expect(window.localStorage.getItem('devflow_token')).toBe('good-token');
  });
});
