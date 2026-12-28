import { describe, expect, it } from 'vitest';
import {
  buildLoginFeedbackUrl,
  mapAuthErrorCode,
  parseLoginFeedback,
  validateCredentials,
  validateResetEmail,
} from './auth-feedback';

describe('validateCredentials', () => {
  it('accepts valid email and 8+ character password', () => {
    const result = validateCredentials('user@campus.edu', 'password123');
    expect(result).toEqual({
      ok: true,
      data: { email: 'user@campus.edu', password: 'password123' },
    });
  });

  it('rejects malformed email and short password with field keys only', () => {
    const result = validateCredentials('not-an-email', 'short');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fields).toEqual(['email', 'password']);
    }
  });

  it('rejects only password when email is valid', () => {
    const result = validateCredentials('user@campus.edu', '1234567');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fields).toEqual(['password']);
    }
  });
});

describe('validateResetEmail', () => {
  it('accepts valid email', () => {
    expect(validateResetEmail('user@campus.edu')).toEqual({ ok: true, email: 'user@campus.edu' });
  });

  it('rejects malformed or empty email', () => {
    expect(validateResetEmail('')).toEqual({ ok: false, fields: ['email'] });
    expect(validateResetEmail('bad-email')).toEqual({ ok: false, fields: ['email'] });
  });
});

describe('mapAuthErrorCode', () => {
  it('maps invalid credentials and unconfirmed email without account enumeration', () => {
    expect(mapAuthErrorCode('signin', { code: 'invalid_credentials' })).toBe('invalid_credentials');
    expect(mapAuthErrorCode('signin', { message: 'Invalid login credentials' })).toBe(
      'invalid_credentials',
    );
    expect(mapAuthErrorCode('signin', { code: 'email_not_confirmed' })).toBe('invalid_credentials');
  });

  it('maps weak password on sign-up', () => {
    expect(mapAuthErrorCode('signup', { code: 'weak_password' })).toBe('weak_password');
    expect(
      mapAuthErrorCode('signup', { message: 'Password should be at least 8 characters' }),
    ).toBe('weak_password');
  });

  it('maps user_already_exists generically on sign-up', () => {
    expect(
      mapAuthErrorCode('signup', { code: 'user_already_exists', message: 'User already registered' }),
    ).toBe('signup_failed');
  });

  it('maps rate limit and network errors safely', () => {
    expect(mapAuthErrorCode('reset', { status: 429 })).toBe('rate_limited');
    expect(mapAuthErrorCode('signin', { code: 'over_request_rate_limit' })).toBe('rate_limited');
    expect(mapAuthErrorCode('signin', new TypeError('fetch failed'))).toBe('network_error');
    expect(mapAuthErrorCode('reset', { name: 'AuthRetryableFetchError', status: 0 })).toBe(
      'network_error',
    );
  });

  it('maps email_address_invalid to invalid_email and highlights email only', () => {
    expect(mapAuthErrorCode('signup', { code: 'email_address_invalid' })).toBe('invalid_email');
    expect(mapAuthErrorCode('reset', { code: 'email_address_invalid' })).toBe('invalid_email');
    expect(parseLoginFeedback({ flow: 'signup', error: 'invalid_email' })).toEqual({
      flow: 'signup',
      error: 'invalid_email',
      message: 'Enter a valid email address.',
      fields: ['email'],
    });
  });

  it('maps validation_failed to a non-highlighting message when no fields are provided', () => {
    expect(mapAuthErrorCode('signin', { code: 'validation_failed' })).toBe('invalid_input');
    expect(mapAuthErrorCode('signup', { code: 'validation_failed' })).toBe('invalid_input');
    expect(mapAuthErrorCode('reset', { code: 'validation_failed' })).toBe('invalid_input');
    for (const flow of ['signin', 'signup', 'reset'] as const) {
      const feedback = parseLoginFeedback({ flow, error: 'invalid_input' });
      expect(feedback?.fields).toEqual([]);
      expect(feedback?.message).toBe('Please check your details and try again.');
      expect(feedback?.message).not.toContain('highlighted');
    }
    expect(parseLoginFeedback({ flow: 'reset', error: 'invalid_input', fields: 'email' })).toEqual({
      flow: 'reset',
      error: 'invalid_input',
      message: 'Enter a valid email address.',
      fields: ['email'],
    });
  });

  it('never leaks raw GoTrue error strings', () => {
    const raw = 'GoTrue internal error: postgres role mismatch for user@campus.edu';
    const code = mapAuthErrorCode('signin', { message: raw });
    expect(code).toBe('auth_failed');
    const feedback = parseLoginFeedback({ flow: 'signin', error: code });
    expect(feedback?.message).not.toContain('GoTrue');
    expect(feedback?.message).not.toContain('user@campus.edu');
  });
});

describe('buildLoginFeedbackUrl and parseLoginFeedback', () => {
  it('builds safe feedback URLs with no credentials or raw errors', () => {
    const url = buildLoginFeedbackUrl({
      flow: 'signup',
      error: 'invalid_input',
      fields: ['email', 'password'],
    });
    expect(url).toBe('/login?flow=signup&error=invalid_input&fields=email%2Cpassword');
    expect(buildLoginFeedbackUrl({ flow: 'reset', status: 'reset_sent' })).toBe(
      '/forgot-password?flow=reset&status=reset_sent',
    );
    expect(parseLoginFeedback({ flow: 'signup', error: 'invalid_input', fields: 'email,password' }))
      .toEqual({
        flow: 'signup',
        error: 'invalid_input',
        message: 'Please check the highlighted fields and try again.',
        fields: ['email', 'password'],
      });
  });

  it('uses neutral copy for password reset success', () => {
    const feedback = parseLoginFeedback({ flow: 'reset', status: 'reset_sent' });
    expect(feedback?.status).toBe('reset_sent');
    expect(feedback?.message).toContain('We never reveal whether an email exists.');
  });

  it('ignores unknown flows, arbitrary error strings, and invalid fields', () => {
    expect(parseLoginFeedback({ flow: 'unknown', error: 'invalid_credentials' })).toBeNull();
    expect(parseLoginFeedback({ flow: 'signin', error: 'Raw GoTrue text' })).toBeNull();
    expect(
      parseLoginFeedback({ flow: 'signup', error: 'invalid_input', fields: 'email,token,password' })
        ?.fields,
    ).toEqual(['email', 'password']);
  });
});
