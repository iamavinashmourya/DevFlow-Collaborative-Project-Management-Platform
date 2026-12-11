/**
 * Contract tests: the auth UI against main's auth router, over HTTP.
 *
 * The UI's requests go to an in-process Express app that mounts
 * server/src/routes/auth.routes.js at /api/v1/auth as server/src/app.js does (its zod
 * schemas, rate limiter, controller, auth.service with bcrypt + JWT, requireAuth) and
 * the shared error handler, so a change to the request or response contract (for
 * example the `accessToken` field) breaks these tests.
 *
 * This is not an end-to-end test: Prisma is replaced by an in-memory user table, and
 * there is no database, full server process or browser.
 */
import bcrypt from 'bcryptjs';
import express from 'express';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import authRoutes from '../../../../server/src/routes/auth.routes.js';
import { createErrorHandler } from '../../../../server/src/middleware/error-handler.js';
import { apiRequest, getStoredToken } from '../../lib/api.js';
import { renderRoute } from '../../test/utils.jsx';
import { TEST_PASSWORD } from '../../test/credentials.js';

const db = vi.hoisted(() => {
  const users = new Map();
  let nextCreateError = null;
  const pick = (record, select) => (select ? Object.fromEntries(Object.keys(select).map((key) => [key, record[key]])) : { ...record });
  return {
    users,
    failNextCreate(error) { nextCreateError = error; },
    prisma: {
      user: {
        async create({ data, select }) {
          if (nextCreateError) { const error = nextCreateError; nextCreateError = null; throw error; }
          if ([...users.values()].some((user) => user.email === data.email)) {
            throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
          }
          const record = { id: `user-${users.size + 1}`, isActive: true, ...data };
          users.set(record.id, record);
          return pick(record, select);
        },
        async findUnique({ where, select }) {
          const record = where.id ? users.get(where.id) : [...users.values()].find((user) => user.email === where.email);
          return record ? pick(record, select) : null;
        },
      },
    },
  };
});
vi.mock('../../../../server/src/config/database.js', () => ({ prisma: db.prisma }));

const realFetch = globalThis.fetch;
const signingKey = ['contract', 'test', 'signing', 'key', 'not', 'a', 'real', 'value'].join('-');
let server;
let baseUrl;
let previousSecret;

beforeAll(async () => {
  previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = signingKey;
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', authRoutes); // same mount point as server/src/app.js
  app.use(createErrorHandler({ warn() {}, error() {}, info() {} }));
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  if (previousSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousSecret;
});

beforeEach(async () => {
  db.users.clear();
  await db.prisma.user.create({ data: { name: 'Existing User', email: 'taken@example.com', passwordHash: await bcrypt.hash(TEST_PASSWORD, 4) } });
  // Send the UI's relative /api/v1 requests to the test server. The signal is dropped
  // because jsdom's AbortSignal is not accepted by Node's fetch.
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, { signal: _signal, ...init } = {}) => realFetch(`${baseUrl}${url}`, init));
});

const field = (name) => screen.getByLabelText(new RegExp(`^${name}`, 'i'), { selector: 'input' });

async function fillRegister(user, { email = 'jane@example.com', password = TEST_PASSWORD } = {}) {
  await user.type(field('full name'), 'Jane Doe');
  await user.type(field('email'), email);
  await user.type(field('password'), password);
  await user.type(field('confirm password'), password);
  await user.click(screen.getByRole('button', { name: /create account/i }));
}

async function fillLogin(user, { email = 'taken@example.com', password = TEST_PASSWORD } = {}) {
  await user.type(field('email'), email);
  await user.type(field('password'), password);
  await user.click(screen.getByRole('button', { name: /sign in/i }));
}

/** GET /api/v1/auth/me with the stored session, through the client every feature uses. */
const fetchProfile = () => apiRequest('/auth/me');

describe('registration contract (POST /api/v1/auth/register on main)', () => {
  it('a password the UI accepts passes the server policy, and the returned accessToken is a working session', async () => {
    const user = userEvent.setup();
    renderRoute('/register');

    await fillRegister(user, { email: 'Jane@Example.com' });

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/onboarding'), { timeout: 10000 });
    expect([...db.users.values()].map((u) => u.email)).toContain('jane@example.com');
    expect(getStoredToken()).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);

    const profile = await fetchProfile();
    expect(profile.data.user).toMatchObject({ name: 'Jane Doe', email: 'jane@example.com' });
  }, 20000);

  it('shows the validateRequest error on the field for an email the server rejects', async () => {
    const user = userEvent.setup();
    renderRoute('/register');

    // Passes the UI's light email check but not the server's zod email rule.
    await fillRegister(user, { email: 'jane..doe@example.com' });

    expect(await screen.findByText('Invalid email')).toBeInTheDocument();
    expect(field('email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(/fix the highlighted fields/i);
    expect(getStoredToken()).toBeNull();
  });

  it('shows the 409 EMAIL_ALREADY_REGISTERED error from auth.service', async () => {
    const user = userEvent.setup();
    renderRoute('/register');

    await fillRegister(user, { email: 'taken@example.com' });

    expect(await screen.findByRole('alert', {}, { timeout: 10000 })).toHaveTextContent(/already exists/i);
    expect(screen.getByRole('link', { name: /sign in instead/i })).toBeInTheDocument();
    expect(getStoredToken()).toBeNull();
  }, 20000);

  it('never shows raw 500 details from the error handler', async () => {
    db.failNextCreate(new Error('connect ECONNREFUSED 10.0.0.5:5432'));
    const user = userEvent.setup();
    renderRoute('/register');

    await fillRegister(user);

    const alert = await screen.findByRole('alert', {}, { timeout: 10000 });
    expect(alert).toHaveTextContent(/something went wrong/i);
    expect(alert).not.toHaveTextContent(/ECONNREFUSED/);
  }, 20000);
});

describe('login contract (POST /api/v1/auth/login on main)', () => {
  it('stores data.accessToken as the shared session, which requireAuth accepts', async () => {
    const user = userEvent.setup();
    renderRoute('/login');

    await fillLogin(user, { email: ' Taken@Example.com ' });

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/onboarding'));
    const profile = await fetchProfile();
    expect(profile.data.user).toMatchObject({ email: 'taken@example.com', name: 'Existing User' });
  });

  it('shows the 401 INVALID_CREDENTIALS response as a generic credentials error', async () => {
    const user = userEvent.setup();
    renderRoute('/login');

    await fillLogin(user, { password: `${TEST_PASSWORD}x` });

    expect(await screen.findByRole('alert')).toHaveTextContent(/incorrect email or password/i);
    expect(getStoredToken()).toBeNull();
  });

  it('maps the 400 validation response onto the email field', async () => {
    const user = userEvent.setup();
    renderRoute('/login');

    await fillLogin(user, { email: 'jane..doe@example.com' });

    expect(await screen.findByText('Invalid email')).toBeInTheDocument();
    expect(field('email')).toHaveAttribute('aria-invalid', 'true');
  });

  it('signs out when requireAuth later rejects the session (deactivated account)', async () => {
    const user = userEvent.setup();
    renderRoute('/login');
    await fillLogin(user);
    await waitFor(() => expect(getStoredToken()).not.toBeNull());

    [...db.users.values()][0].isActive = false;
    const error = await fetchProfile().catch((e) => e);

    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED', sessionExpired: true });
    expect(getStoredToken()).toBeNull();
  });
});
