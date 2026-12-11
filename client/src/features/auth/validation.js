/**
 * Client-side validation rules for the auth forms.
 * They mirror the server schemas so users get instant feedback, but the server
 * remains the source of truth:
 *   - register: server/src/schemas/registration.schema.js
 *   - login:    email + non-empty password of at most 72 bytes (#224)
 */

export const PASSWORD_MIN_LENGTH = 12;
// bcrypt only uses the first 72 bytes, so the server rejects longer passwords.
export const PASSWORD_MAX_BYTES = 72;
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 100;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOO_LONG = 'Password is too long. Use at most 72 characters (fewer if it has emoji or accented letters).';

export function byteLength(value) {
  return new TextEncoder().encode(value).length;
}

export const passwordRules = [
  { id: 'length', label: `At least ${PASSWORD_MIN_LENGTH} characters`, test: (v) => v.length >= PASSWORD_MIN_LENGTH },
  { id: 'lower', label: 'A lowercase letter', test: (v) => /[a-z]/.test(v) },
  { id: 'upper', label: 'An uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { id: 'number', label: 'A number', test: (v) => /[0-9]/.test(v) },
  { id: 'symbol', label: 'A symbol, like ! or #', test: (v) => /[^A-Za-z0-9]/.test(v) }
];

export function validateEmail(email) {
  const value = email.trim();
  if (!value) return 'Email is required.';
  if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address, like name@example.com.';
  return undefined;
}

export function validateLogin({ email, password }) {
  const errors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  if (!password) errors.password = 'Password is required.';
  else if (byteLength(password) > PASSWORD_MAX_BYTES) errors.password = TOO_LONG;
  return errors;
}

export function validateRegister({ name, email, password, confirmPassword }) {
  const errors = {};
  const trimmedName = name.trim();
  if (!trimmedName) errors.name = 'Full name is required.';
  else if (trimmedName.length < NAME_MIN_LENGTH) errors.name = `Name must be at least ${NAME_MIN_LENGTH} characters.`;
  else if (trimmedName.length > NAME_MAX_LENGTH) errors.name = `Name must be ${NAME_MAX_LENGTH} characters or fewer.`;

  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  if (!password) errors.password = 'Password is required.';
  else {
    const failed = passwordRules.find((rule) => !rule.test(password));
    if (failed) errors.password = `Password needs: ${failed.label.toLowerCase()}.`;
    else if (byteLength(password) > PASSWORD_MAX_BYTES) errors.password = TOO_LONG;
  }

  if (!confirmPassword) errors.confirmPassword = 'Please confirm your password.';
  else if (password && confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}
