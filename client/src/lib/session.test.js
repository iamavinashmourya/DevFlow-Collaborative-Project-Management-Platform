import { describe, expect, it } from 'vitest';
import { makeJwt } from '../test/utils.jsx';
import { clearAccessToken, getStoredToken, setAccessToken } from './api.js';
import { getSessionStatus, isTokenExpired } from './session.js';

describe('isTokenExpired', () => {
  it('is false for a token that expires in the future', () => expect(isTokenExpired(makeJwt(3600))).toBe(false));
  it('is true for a token whose exp is in the past', () => expect(isTokenExpired(makeJwt(-1))).toBe(true));
  it('is true for a malformed token or one without exp', () => {
    expect(isTokenExpired('not-a-jwt')).toBe(true);
    expect(isTokenExpired(`${btoa('{}')}.${btoa('{"sub":"u1"}')}.sig`)).toBe(true);
  });
});

describe('getSessionStatus', () => {
  it("reports 'none' when nothing is stored", () => expect(getSessionStatus()).toBe('none'));

  it("reports 'active' for a valid token stored by setAccessToken", () => {
    setAccessToken(makeJwt(3600));
    expect(window.localStorage.getItem('devflow_token')).toBe(getStoredToken());
    expect(getSessionStatus()).toBe('active');
  });

  it("reports 'expired' without modifying storage (safe to call during render)", () => {
    setAccessToken(makeJwt(-60));
    expect(getSessionStatus()).toBe('expired');
    expect(getSessionStatus()).toBe('expired');
    expect(getStoredToken()).not.toBeNull();
  });

  it("reports 'none' after sign out", () => {
    setAccessToken(makeJwt(3600));
    clearAccessToken();
    expect(getSessionStatus()).toBe('none');
  });

  it('survives blocked storage', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); } };
    expect(getSessionStatus({ storage: blocked })).toBe('none');
  });
});
