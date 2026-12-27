import { NextResponse, type NextRequest } from 'next/server';
import { shellUrl } from '@campuz360/auth';
import { createClient } from '@campuz360/auth/server';
import {
  RECOVERY_COOKIE_NAME,
  getClearedRecoveryCookieOptions,
  getRecoveryCookieOptions,
  hasRecoveryAmrClaim,
} from '../../../lib/password-reset';

function redirectInvalid() {
  const response = NextResponse.redirect(shellUrl('/nexus/reset?status=invalid'));
  response.cookies.set(RECOVERY_COOKIE_NAME, '', getClearedRecoveryCookieOptions());
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');

  if (tokenHash && type !== 'recovery') {
    return redirectInvalid();
  }

  if (!code && !(tokenHash && type === 'recovery')) {
    return redirectInvalid();
  }

  const supabase = await createClient();
  const { data, error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({
        token_hash: tokenHash!,
        type: 'recovery',
      });

  if (error || !data.session) {
    return redirectInvalid();
  }

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(
    data.session.access_token,
  );
  if (claimsError || !hasRecoveryAmrClaim(claimsData?.claims.amr)) {
    await supabase.auth.signOut({ scope: 'local' });
    return redirectInvalid();
  }

  const response = NextResponse.redirect(shellUrl('/nexus/reset'));
  response.cookies.set(RECOVERY_COOKIE_NAME, '1', getRecoveryCookieOptions());
  return response;
}
