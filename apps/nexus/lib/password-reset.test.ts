import { describe, expect, it } from 'vitest';
import {
  RECOVERY_COOKIE_PATH,
  classifyResetParams,
  getClearedRecoveryCookieOptions,
  getPasswordValidationStatus,
  getResetFormError,
  hasRecoveryAmrClaim,
  newPasswordSchema,
} from './password-reset';

describe('newPasswordSchema', () => {
  it('accepts matching passwords of at least 8 characters', () => {
    const result = newPasswordSchema.safeParse({
      password: 'password123',
      confirmPassword: 'password123',
    });
    expect(result.success).toBe(true);
  });

  it('rejects passwords shorter than 8 characters', () => {
    const result = newPasswordSchema.safeParse({
      password: 'short',
      confirmPassword: 'short',
    });
    expect(result.success).toBe(false);
    expect(getPasswordValidationStatus('short', 'short')).toBe('too_short');
  });

  it('rejects mismatched passwords', () => {
    const result = newPasswordSchema.safeParse({
      password: 'password123',
      confirmPassword: 'password456',
    });
    expect(result.success).toBe(false);
    expect(getPasswordValidationStatus('password123', 'password456')).toBe('mismatch');
  });
});

describe('classifyResetParams', () => {
  it('routes PKCE code to callback handler', () => {
    expect(classifyResetParams({ code: 'abc123' })).toEqual({
      kind: 'callback',
      query: 'code=abc123',
    });
  });

  it('routes recovery token_hash to callback handler', () => {
    expect(classifyResetParams({ token_hash: 'hash1', type: 'recovery' })).toEqual({
      kind: 'callback',
      query: 'token_hash=hash1&type=recovery',
    });
  });

  it('rejects non-recovery token_hash types', () => {
    expect(classifyResetParams({ token_hash: 'hash1', type: 'signup' })).toEqual({
      kind: 'error',
      status: 'invalid',
    });
  });

  it('treats Supabase error query params as invalid link state', () => {
    expect(classifyResetParams({ error: 'access_denied', error_code: 'otp_expired' })).toEqual({
      kind: 'error',
      status: 'invalid',
    });
  });

  it('accepts known status values and ignores unknown ones', () => {
    expect(classifyResetParams({ status: 'success' })).toEqual({
      kind: 'page',
      status: 'success',
    });
    expect(classifyResetParams({ status: 'something_else' })).toEqual({
      kind: 'page',
      status: null,
    });
  });

  it('rejects ambiguous repeated auth params and mixed non-recovery token_hash', () => {
    expect(classifyResetParams({ code: ['a', 'b'] })).toEqual({
      kind: 'error',
      status: 'invalid',
    });
    expect(classifyResetParams({ code: 'abc123', token_hash: 'h', type: 'signup' })).toEqual({
      kind: 'error',
      status: 'invalid',
    });
  });
});

describe('getClearedRecoveryCookieOptions', () => {
  it('expires the recovery cookie with matching path and security flags', () => {
    expect(getClearedRecoveryCookieOptions()).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: RECOVERY_COOKIE_PATH,
      maxAge: 0,
    });
  });
});

describe('hasRecoveryAmrClaim', () => {
  it('accepts object and string AMR formats containing recovery', () => {
    expect(hasRecoveryAmrClaim([{ method: 'recovery', timestamp: 1700000000 }])).toBe(true);
    expect(hasRecoveryAmrClaim(['otp', 'recovery'])).toBe(true);
  });

  it('rejects non-recovery, empty, or malformed AMR claims', () => {
    expect(hasRecoveryAmrClaim([{ method: 'password', timestamp: 1700000000 }])).toBe(false);
    expect(hasRecoveryAmrClaim([{ method: 'otp', timestamp: 1700000000 }])).toBe(false);
    expect(hasRecoveryAmrClaim(['password'])).toBe(false);
    expect(hasRecoveryAmrClaim([])).toBe(false);
    expect(hasRecoveryAmrClaim(undefined)).toBe(false);
    expect(hasRecoveryAmrClaim(null)).toBe(false);
  });
});

describe('getResetFormError', () => {
  it('returns user-friendly messages for form errors only', () => {
    expect(getResetFormError('too_short')).toMatch(/8 characters/);
    expect(getResetFormError('mismatch')).toMatch(/match/i);
    expect(getResetFormError('update_failed')).toBeTruthy();
    expect(getResetFormError('success')).toBeNull();
    expect(getResetFormError(null)).toBeNull();
  });
});
