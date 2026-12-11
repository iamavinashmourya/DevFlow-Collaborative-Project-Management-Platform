import { describe, expect, it } from 'vitest';
import { validateEmail, validateLogin, validateRegister } from './validation.js';
import { TEST_PASSWORD } from '../../test/credentials.js';

describe('validateEmail', () => {
  it('requires a value', () => expect(validateEmail('  ')).toMatch(/required/));
  it('rejects malformed emails', () => expect(validateEmail('jane@example')).toMatch(/valid email/));
  it('accepts valid emails with surrounding whitespace', () => expect(validateEmail(' jane@example.com ')).toBeUndefined());
});

describe('validateLogin', () => {
  it('flags missing fields', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({
      email: 'Email is required.',
      password: 'Password is required.'
    });
  });
  it('passes with valid input', () => expect(validateLogin({ email: 'a@b.io', password: 'x' })).toEqual({}));
});

describe('validateRegister', () => {
  const valid = { name: 'Jane Doe', email: 'jane@example.com', password: TEST_PASSWORD, confirmPassword: TEST_PASSWORD };

  it('passes with valid input', () => expect(validateRegister(valid)).toEqual({}));
  it('requires a name of at least 2 characters', () => {
    expect(validateRegister({ ...valid, name: ' ' }).name).toMatch(/required/);
    expect(validateRegister({ ...valid, name: 'J' }).name).toMatch(/at least 2/);
  });
  it('applies the server password policy (12+ chars, lower, upper, number, symbol)', () => {
    const check = (password) => validateRegister({ ...valid, password, confirmPassword: password }).password;
    expect(check('Sh0rt!pw')).toMatch(/12 characters/);
    expect(check('ALLUPPER1234!')).toMatch(/lowercase/);
    expect(check('alllower1234!')).toMatch(/uppercase/);
    expect(check('NoNumbersHere!')).toMatch(/number/);
    expect(check('NoSymbols1234')).toMatch(/symbol/);
    expect(check(TEST_PASSWORD)).toBeUndefined();
  });
  it('requires matching confirmation', () => {
    expect(validateRegister({ ...valid, confirmPassword: 'other123' }).confirmPassword).toMatch(/do not match/);
  });

  it('matches the backend limits (name ≤ 100 characters, password ≤ 72 bytes)', () => {
    expect(validateRegister({ ...valid, name: 'a'.repeat(100) }).name).toBeUndefined();
    expect(validateRegister({ ...valid, name: 'a'.repeat(101) }).name).toMatch(/100 characters/);
    const long = `Aa1!${'b'.repeat(69)}`; // 73 bytes
    expect(validateRegister({ ...valid, password: long, confirmPassword: long }).password).toMatch(/too long/);
    const emoji = `Aa1!${'😀'.repeat(18)}`; // 22 characters but 76 bytes
    expect(validateRegister({ ...valid, password: emoji, confirmPassword: emoji }).password).toMatch(/too long/);
  });
});

describe('validateLogin password length', () => {
  it('rejects passwords over 72 bytes like the login API', () => {
    expect(validateLogin({ email: 'a@b.io', password: 'x'.repeat(73) }).password).toMatch(/too long/);
    expect(validateLogin({ email: 'a@b.io', password: 'x'.repeat(72) })).toEqual({});
  });
});
