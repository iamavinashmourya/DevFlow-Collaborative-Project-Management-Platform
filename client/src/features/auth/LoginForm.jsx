import { useEffect, useRef, useState } from 'react';
import { Alert, Button, PasswordField, TextField } from '../../shared/ui/index.js';
import { useForm } from '../../shared/hooks/useForm.js';
import { login } from './authApi.js';
import { setAccessToken } from '../../lib/api.js';
import { validateLogin } from './validation.js';

function loginErrorMessage(error, hasFieldErrors) {
  if (error.status === 401) return 'Incorrect email or password. Please try again.';
  // Backend validation failure (400/422), with or without per-field details.
  if (error.status === 400 || error.status === 422) {
    return hasFieldErrors ? 'Please fix the highlighted fields and try again.' : 'Please check your email and password and try again.';
  }
  return error.message;
}

/**
 * Login form: inline validation, loading state, API error handling.
 * Stores the session, then calls `onSuccess({ accessToken, user })`.
 */
export default function LoginForm({ defaultEmail = '', onSuccess, autoFocusPassword = false }) {
  const { values, errors, register, validateAll, applyServerErrors } = useForm({
    initialValues: { email: defaultEmail, password: '' },
    validate: validateLogin
  });
  const [status, setStatus] = useState('idle'); // idle | submitting
  const [formError, setFormError] = useState('');
  const abortRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    if (autoFocusPassword) passwordRef.current?.focus();
  }, [autoFocusPassword]);

  const passwordField = register('password');

  async function handleSubmit(event) {
    event.preventDefault();
    if (status === 'submitting') return;
    setFormError('');
    if (!validateAll()) return;

    setStatus('submitting');
    abortRef.current = new AbortController();
    try {
      const result = await login(values, { signal: abortRef.current.signal });
      setAccessToken(result.accessToken);
      setStatus('idle');
      onSuccess?.(result);
    } catch (error) {
      if (error.name === 'AbortError') return;
      const hasFieldErrors = applyServerErrors(error.fieldErrors);
      setFormError(loginErrorMessage(error, hasFieldErrors));
      setStatus('idle');
    }
  }

  return (
    <form className="auth-form" noValidate onSubmit={handleSubmit} aria-describedby={formError ? 'login-error' : undefined}>
      {formError && (
        <Alert id="login-error" variant="error" title="Sign-in failed">
          {formError}
        </Alert>
      )}
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        error={errors.email}
        {...register('email')}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        required
        error={errors.password}
        {...passwordField}
        ref={(node) => {
          passwordField.ref(node);
          passwordRef.current = node;
        }}
      />
      <Button type="submit" className="ui-button--primary ui-button--block" loading={status === 'submitting'} loadingText="Signing in…">
        Sign in
      </Button>
    </form>
  );
}
