import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeJwt, mockFetchResponse, mockPendingFetch, renderRoute } from '../test/utils.jsx';
import { TEST_PASSWORD } from '../test/credentials.js';

const emailInput = () => screen.getByLabelText(/^email/i);
const passwordInput = () => screen.getByLabelText(/^password/i, { selector: 'input' });
const submitButton = () => screen.getByRole('button', { name: /sign in/i });

describe('LoginPage', () => {
  it('renders an accessible form with labelled fields', () => {
    renderRoute('/login');
    expect(screen.getByRole('heading', { level: 1, name: /sign in to devflow/i })).toBeInTheDocument();
    expect(emailInput()).toHaveAttribute('type', 'email');
    expect(emailInput()).toHaveAttribute('autocomplete', 'email');
    expect(passwordInput()).toHaveAttribute('type', 'password');
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/register');
  });

  it('shows inline errors on submit, focuses the first invalid field and does not call the API', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockFetchResponse(200, {});
    renderRoute('/login');

    await user.click(submitButton());

    expect(await screen.findByText('Email is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
    expect(emailInput()).toHaveAttribute('aria-invalid', 'true');
    expect(emailInput()).toHaveAccessibleDescription(/email is required/i);
    expect(emailInput()).toHaveFocus();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('validates a field on blur and clears the error once fixed', async () => {
    const user = userEvent.setup();
    renderRoute('/login');

    await user.type(emailInput(), 'jane@');
    expect(screen.queryByText(/valid email/i)).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByText(/enter a valid email/i)).toBeInTheDocument();

    await user.type(emailInput(), 'example.com');
    expect(screen.queryByText(/enter a valid email/i)).not.toBeInTheDocument();
  });

  it('toggles password visibility with an accessible button', async () => {
    const user = userEvent.setup();
    renderRoute('/login');
    const toggle = screen.getByRole('button', { name: /show password/i });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(passwordInput()).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows a loading state while signing in, then stores the session and continues to onboarding', async () => {
    const user = userEvent.setup();
    const { spy, respond } = mockPendingFetch();
    renderRoute('/login');

    await user.type(emailInput(), ' Jane@Example.com ');
    await user.type(passwordInput(), TEST_PASSWORD);
    await user.click(submitButton());

    const busy = screen.getByRole('button', { name: /signing in/i });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(busy).toHaveAttribute('aria-disabled', 'true');

    const [url, init] = spy.mock.calls[0];
    expect(url).toBe('/api/v1/auth/login');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ email: 'jane@example.com', password: TEST_PASSWORD });

    respond(200, { success: true, data: { accessToken: 'jwt-token', user: { id: 'u1', name: 'Jane', email: 'jane@example.com' } } });

    expect(await screen.findByRole('heading', { name: /onboarding/i })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/onboarding');
    expect(window.localStorage.getItem('devflow_token')).toBe('jwt-token');
  });

  it('returns to the ?next= page after signing in (invitation flow)', async () => {
    const user = userEvent.setup();
    mockFetchResponse(200, { success: true, data: { accessToken: 'jwt-token', user: { id: 'u1' } } });
    renderRoute(`/login?next=${encodeURIComponent('/invitations/accept?token=abc')}`);
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', `/register?next=${encodeURIComponent('/invitations/accept?token=abc')}`);

    await user.type(emailInput(), 'jane@example.com');
    await user.type(passwordInput(), TEST_PASSWORD);
    await user.click(submitButton());

    expect(await screen.findByRole('heading', { name: /accept invitation/i })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/invitations/accept?token=abc');
  });

  it.each(['https://evil.example', '//evil.example', '/\\evil.example'])('ignores an unsafe ?next= (%s)', async (next) => {
    const user = userEvent.setup();
    mockFetchResponse(200, { success: true, data: { accessToken: 'jwt-token', user: { id: 'u1' } } });
    renderRoute(`/login?next=${encodeURIComponent(next)}`);
    await user.type(emailInput(), 'jane@example.com');
    await user.type(passwordInput(), TEST_PASSWORD);
    await user.click(submitButton());
    expect(await screen.findByRole('heading', { name: /onboarding/i })).toBeInTheDocument();
  });

  it('offers to continue or sign out when a valid session already exists', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem('devflow_token', makeJwt(3600));
    renderRoute('/login');

    expect(screen.getByRole('heading', { name: /already signed in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue to devflow/i })).toHaveAttribute('href', '/onboarding');
    expect(screen.queryByText(/your session has expired/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign out/i }));
    expect(window.localStorage.getItem('devflow_token')).toBeNull();
    expect(screen.getByRole('heading', { name: /sign in to devflow/i })).toBeInTheDocument();
  });

  it('prevents duplicate submissions while a request is in flight', async () => {
    const user = userEvent.setup();
    const { spy } = mockPendingFetch();
    renderRoute('/login');
    await user.type(emailInput(), 'jane@example.com');
    await user.type(passwordInput(), TEST_PASSWORD);
    await user.click(submitButton());
    await user.click(screen.getByRole('button', { name: /signing in/i }));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('shows a generic message for invalid credentials (401)', async () => {
    const user = userEvent.setup();
    mockFetchResponse(401, { success: false, message: 'Invalid credentials' });
    renderRoute('/login');
    await user.type(emailInput(), 'jane@example.com');
    await user.type(passwordInput(), 'wrongpass1');
    await user.click(submitButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/incorrect email or password/i);
    expect(submitButton()).not.toHaveAttribute('aria-busy');
  });

  it('shows a friendly error when the server cannot be reached', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    renderRoute('/login');
    await user.type(emailInput(), 'jane@example.com');
    await user.type(passwordInput(), TEST_PASSWORD);
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the server/i);
  });

  it('shows rate-limit feedback (429)', async () => {
    const user = userEvent.setup();
    mockFetchResponse(429, undefined);
    renderRoute('/login');
    await user.type(emailInput(), 'jane@example.com');
    await user.type(passwordInput(), TEST_PASSWORD);
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i);
  });

  it('shows a success banner and prefills the email after registration', async () => {
    renderRoute('/login', { registered: true, email: 'jane@example.com' });
    expect(screen.getByRole('status')).toHaveTextContent(/account created/i);
    expect(emailInput()).toHaveValue('jane@example.com');
    await waitFor(() => expect(passwordInput()).toHaveFocus());
  });

  describe('missing token', () => {
    it.each([
      ['no accessToken field', { user: { id: 'u1', name: 'Jane', email: 'jane@example.com' } }],
      ['an empty accessToken', { accessToken: '', user: { id: 'u1', name: 'Jane' } }],
      ['a whitespace-only accessToken', { accessToken: '   ', user: { id: 'u1', name: 'Jane' } }],
      ['no data at all', undefined]
    ])('treats a 200 login response with %s as a failure', async (_label, data) => {
      const user = userEvent.setup();
      mockFetchResponse(200, { success: true, data });
      renderRoute('/login');
      await user.type(emailInput(), 'jane@example.com');
      await user.type(passwordInput(), TEST_PASSWORD);
      await user.click(submitButton());

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(/sign-in failed/i);
      expect(alert).toHaveTextContent(/didn't start a session/i);
      expect(screen.getByTestId('location')).toHaveTextContent('/login');
      expect(window.localStorage.getItem('devflow_token')).toBeNull();
      expect(submitButton()).not.toHaveAttribute('aria-busy');
    });
  });

  describe('backend validation errors', () => {
    it('shows a friendly message for a 400 without field details (login API shape)', async () => {
      const user = userEvent.setup();
      mockFetchResponse(400, { success: false, message: 'Validation failed' });
      renderRoute('/login');
      await user.type(emailInput(), 'jane@example.com');
      await user.type(passwordInput(), TEST_PASSWORD);
      await user.click(submitButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(/check your email and password/i);
    });

    it('maps shared-middleware field errors (body.email) onto the field', async () => {
      const user = userEvent.setup();
      mockFetchResponse(400, {
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'body.email', message: 'Invalid email', code: 'invalid_string' }]
      });
      renderRoute('/login');
      await user.type(emailInput(), 'jane@example.com');
      await user.type(passwordInput(), TEST_PASSWORD);
      await user.click(submitButton());

      expect(await screen.findByText('Invalid email')).toBeInTheDocument();
      expect(emailInput()).toHaveAttribute('aria-invalid', 'true');
      expect(emailInput()).toHaveFocus();
      expect(screen.getByRole('alert')).toHaveTextContent(/fix the highlighted fields/i);
    });
  });

  describe('expired session', () => {
    it('explains the session expired when redirected from a protected page', () => {
      renderRoute('/login', { sessionExpired: true });
      expect(screen.getByRole('status')).toHaveTextContent(/your session has expired/i);
    });

    it('detects and clears an expired stored token on load', async () => {
      window.localStorage.setItem('devflow_token', makeJwt(-60));
      renderRoute('/login');
      expect(screen.getByRole('status')).toHaveTextContent(/your session has expired/i);
      await waitFor(() => expect(window.localStorage.getItem('devflow_token')).toBeNull());
    });

    it('does not show the notice or clear a still-valid token', () => {
      window.localStorage.setItem('devflow_token', makeJwt(3600));
      renderRoute('/login');
      expect(screen.queryByText(/your session has expired/i)).not.toBeInTheDocument();
      expect(window.localStorage.getItem('devflow_token')).not.toBeNull();
    });
  });

  it('shows a friendly error when the response is not the shared envelope', async () => {
    const user = userEvent.setup();
    mockFetchResponse(200, { accessToken: 'jwt-token' });
    renderRoute('/login');
    await user.type(emailInput(), 'jane@example.com');
    await user.type(passwordInput(), TEST_PASSWORD);
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(/unexpected response/i);
    expect(window.localStorage.getItem('devflow_token')).toBeNull();
  });
});
