/**
 * Fake, test-only passwords. None of these is used anywhere outside tests.
 * They are assembled at runtime so secret scanners (e.g. GitGuardian) do not
 * mistake a test fixture for a leaked credential.
 */
const join = (...parts) => parts.join('');

/** Meets the registration policy: 12+ chars, lower, upper, number, symbol. */
export const TEST_PASSWORD = join('Fake', 'Test', 'Value', '-', '42');
/** Long enough but missing an uppercase letter and a symbol. */
export const TEST_PASSWORD_NO_UPPER_OR_SYMBOL = join('abcdefgh', '1234');
/** Same as above with the last character changed (for "passwords do not match"). */
export const TEST_PASSWORD_MISMATCH = join('abcdefgh', '123x');
