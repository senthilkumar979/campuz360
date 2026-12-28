import { signInSchema } from '@campuz360/contracts';

export type AuthFlow = 'signin' | 'signup' | 'reset';
export type AuthField = 'email' | 'password';
export type AuthErrorCode =
  | 'invalid_input'
  | 'invalid_email'
  | 'invalid_credentials'
  | 'weak_password'
  | 'rate_limited'
  | 'network_error'
  | 'signup_failed'
  | 'reset_failed'
  | 'auth_failed';
export type AuthStatusCode = 'reset_sent';

export interface AuthFeedback {
  flow: AuthFlow;
  error?: AuthErrorCode;
  status?: AuthStatusCode;
  message: string;
  fields: AuthField[];
}

export interface LoginSearchParams {
  flow?: string;
  error?: string;
  status?: string;
  fields?: string;
}

const VALID_FLOWS = new Set<AuthFlow>(['signin', 'signup', 'reset']);
const VALID_FIELDS = new Set<AuthField>(['email', 'password']);

export const FIELD_ERROR_MESSAGES: Record<AuthField, string> = {
  email: 'Enter a valid email address.',
  password: 'Password must be at least 8 characters.',
};

const ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  invalid_input: 'Please check your details and try again.',
  invalid_email: 'Enter a valid email address.',
  invalid_credentials: 'Invalid email or password. Please try again.',
  weak_password: 'Password is too weak. Use at least 8 characters and avoid common passwords.',
  rate_limited: 'Too many attempts. Please wait a moment and try again.',
  network_error: 'Unable to reach the authentication service. Please try again.',
  signup_failed: 'Unable to create your account right now. Please check your details and try again.',
  reset_failed: 'Unable to send a reset link right now. Please try again.',
  auth_failed: 'Authentication failed. Please try again.',
};

const STATUS_MESSAGES: Record<AuthStatusCode, string> = {
  reset_sent:
    'If an account matches that email, a reset link has been sent. We never reveal whether an email exists.',
};

export function validateCredentials(email: unknown, password: unknown) {
  const parsed = signInSchema.safeParse({ email, password });
  if (parsed.success) return { ok: true as const, data: parsed.data };
  const fields = Array.from(
    new Set(
      parsed.error.issues
        .map((issue) => String(issue.path[0] ?? ''))
        .filter((key): key is AuthField => VALID_FIELDS.has(key as AuthField)),
    ),
  );
  return { ok: false as const, fields };
}

export function validateResetEmail(email: unknown) {
  const parsed = signInSchema.shape.email.safeParse(email);
  if (parsed.success) return { ok: true as const, email: parsed.data };
  return { ok: false as const, fields: ['email'] as AuthField[] };
}

const NETWORK_MARKERS = ['fetch failed', 'network', 'econnrefused', 'timeout'];
const RATE_LIMIT_MARKERS = ['rate limit', 'too many requests'];

export function mapAuthErrorCode(flow: AuthFlow, error: unknown): AuthErrorCode {
  if (error instanceof TypeError) return 'network_error';
  const err = (error ?? {}) as { code?: string; name?: string; status?: number; message?: string };
  const code = (err.code ?? '').toLowerCase();
  const msg = (err.message ?? '').toLowerCase();

  if (err.name === 'AuthRetryableFetchError' || err.status === 0 || NETWORK_MARKERS.some((m) => msg.includes(m))) {
    return 'network_error';
  }
  if (err.status === 429 || code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || RATE_LIMIT_MARKERS.some((m) => msg.includes(m))) {
    return 'rate_limited';
  }
  if (flow === 'signup' && (code === 'weak_password' || msg.includes('weak password') || msg.includes('password should be'))) {
    return 'weak_password';
  }
  if (flow === 'signin' && (code === 'invalid_credentials' || code === 'email_not_confirmed' || msg.includes('invalid login credentials'))) {
    return 'invalid_credentials';
  }
  if (code === 'email_address_invalid') return 'invalid_email';
  if (code === 'validation_failed') return 'invalid_input';
  if (flow === 'signup') return 'signup_failed';
  if (flow === 'reset') return 'reset_failed';
  return 'auth_failed';
}

export function buildLoginFeedbackUrl(params: {
  flow: AuthFlow;
  error?: AuthErrorCode;
  status?: AuthStatusCode;
  fields?: AuthField[];
}): string {
  const query = new URLSearchParams({ flow: params.flow });
  if (params.error) query.set('error', params.error);
  if (params.status) query.set('status', params.status);
  if (params.fields?.length) query.set('fields', params.fields.join(','));
  const path = params.flow === 'reset' ? '/forgot-password' : '/login';
  return `${path}?${query.toString()}`;
}

export function parseLoginFeedback(params: LoginSearchParams): AuthFeedback | null {
  if (!params.flow || !VALID_FLOWS.has(params.flow as AuthFlow)) return null;
  const flow = params.flow as AuthFlow;
  const fields = (params.fields ?? '')
    .split(',')
    .filter((f): f is AuthField => VALID_FIELDS.has(f as AuthField));

  if (params.error && params.error in ERROR_MESSAGES) {
    const error = params.error as AuthErrorCode;
    if (error === 'invalid_email') {
      return { flow, error, message: ERROR_MESSAGES.invalid_email, fields: ['email'] };
    }
    const message =
      error === 'invalid_input' && fields.length > 0
        ? flow === 'reset'
          ? FIELD_ERROR_MESSAGES.email
          : 'Please check the highlighted fields and try again.'
        : ERROR_MESSAGES[error];
    return { flow, error, message, fields };
  }
  if (params.status && params.status in STATUS_MESSAGES) {
    const status = params.status as AuthStatusCode;
    return { flow, status, message: STATUS_MESSAGES[status], fields: [] };
  }
  return null;
}
