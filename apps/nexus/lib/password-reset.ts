import { z } from 'zod';

export const RECOVERY_COOKIE_NAME = 'nexus_recovery';
export const RECOVERY_COOKIE_PATH = '/nexus/reset';
export const RECOVERY_COOKIE_MAX_AGE = 600;

export function getRecoveryCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: RECOVERY_COOKIE_PATH,
    maxAge: RECOVERY_COOKIE_MAX_AGE,
    secure: process.env.NODE_ENV === 'production',
  };
}

export function getClearedRecoveryCookieOptions() {
  return {
    ...getRecoveryCookieOptions(),
    maxAge: 0,
  };
}

export const newPasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export type ResetStatus =
  | 'success'
  | 'invalid'
  | 'expired'
  | 'too_short'
  | 'mismatch'
  | 'update_failed';

const VALID_STATUSES = new Set<ResetStatus>([
  'success',
  'invalid',
  'expired',
  'too_short',
  'mismatch',
  'update_failed',
]);

export interface ResetSearchParams {
  code?: string | string[];
  token_hash?: string | string[];
  type?: string | string[];
  error?: string | string[];
  error_code?: string | string[];
  status?: string | string[];
}

export type ResetRouteIntent =
  | { kind: 'error'; status: 'invalid' }
  | { kind: 'callback'; query: string }
  | { kind: 'page'; status: ResetStatus | null };

function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function classifyResetParams(params: ResetSearchParams): ResetRouteIntent {
  if (params.error || params.error_code) {
    return { kind: 'error', status: 'invalid' };
  }

  if (
    Array.isArray(params.code) ||
    Array.isArray(params.token_hash) ||
    Array.isArray(params.type)
  ) {
    return { kind: 'error', status: 'invalid' };
  }

  const code = singleParam(params.code);
  const tokenHash = singleParam(params.token_hash);
  const type = singleParam(params.type);

  if (tokenHash && type !== 'recovery') {
    return { kind: 'error', status: 'invalid' };
  }

  if (code) {
    const query = new URLSearchParams({ code }).toString();
    return { kind: 'callback', query };
  }

  if (tokenHash && type === 'recovery') {
    const query = new URLSearchParams({
      token_hash: tokenHash,
      type: 'recovery',
    }).toString();
    return { kind: 'callback', query };
  }

  const rawStatus = singleParam(params.status);
  const status =
    rawStatus && VALID_STATUSES.has(rawStatus as ResetStatus)
      ? (rawStatus as ResetStatus)
      : null;

  return { kind: 'page', status };
}

export function getResetFormError(status: ResetStatus | null): string | null {
  switch (status) {
    case 'too_short':
      return 'Password must be at least 8 characters long.';
    case 'mismatch':
      return 'The passwords do not match. Please re-enter both fields.';
    case 'update_failed':
      return 'We could not update your password. Please try again or choose a different password.';
    default:
      return null;
  }
}

export function getPasswordValidationStatus(
  password: string,
  confirmPassword: string,
): 'too_short' | 'mismatch' | null {
  const parsed = newPasswordSchema.safeParse({ password, confirmPassword });
  if (parsed.success) return null;
  const issue = parsed.error.issues[0];
  if (issue?.path[0] === 'password') return 'too_short';
  return 'mismatch';
}

export function hasRecoveryAmrClaim(amr: unknown): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some((entry) => {
    if (typeof entry === 'string') return entry === 'recovery';
    return typeof entry === 'object' && entry !== null && 'method' in entry && entry.method === 'recovery';
  });
}
