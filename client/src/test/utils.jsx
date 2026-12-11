import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

/**
 * Render the auth routes inside a memory router, in StrictMode like the real app (main.jsx).
 * `path` may include a query string, e.g. '/login?next=%2Fprojects%2Fnew'.
 */
export function renderRoute(path, state) {
  const [pathname, query = ''] = path.split('?');
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[{ pathname, search: query ? `?${query}` : '', state }]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/onboarding" element={<h1>Onboarding</h1>} />
          <Route path="/invitations/accept" element={<h1>Accept invitation</h1>} />
          <Route path="/" element={<h1>Home</h1>} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </StrictMode>
  );
}

/** Mock global fetch with a single JSON response. Returns the spy. */
export function mockFetchResponse(status, body) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(body === undefined ? '' : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' }
    })
  );
}

/** Mock fetch with a promise the test resolves manually (to observe loading states). */
export function mockPendingFetch() {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  const spy = vi.spyOn(globalThis, 'fetch').mockReturnValue(promise);
  return {
    spy,
    respond: (status, body) => resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
  };
}

/** Build an unsigned JWT-shaped token whose `exp` is `secondsFromNow` (negative = already expired). */
export function makeJwt(secondsFromNow) {
  const encode = (value) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const exp = Math.floor(Date.now() / 1000) + secondsFromNow;
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 'u1', exp })}.signature`;
}
