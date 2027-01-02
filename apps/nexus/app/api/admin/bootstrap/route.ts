import { NextResponse } from 'next/server';
import { createClient } from '@campuz360/auth/server';
import { bootstrapAdminSchema } from '@/lib/admin-grants';
import {
  getActiveSessionUser,
  mapAdminRpcError,
  verifyBootstrapSecret,
} from '@/lib/admin-grants-server';

export async function POST(request: Request) {
  if (!process.env.ADMIN_BOOTSTRAP_SECRET || process.env.ADMIN_BOOTSTRAP_SECRET.length < 16) {
    return NextResponse.json({ error: 'Bootstrap endpoint is disabled.' }, { status: 404 });
  }

  const providedSecret = request.headers.get('x-bootstrap-secret');
  if (!verifyBootstrapSecret(providedSecret)) {
    return NextResponse.json({ error: 'Invalid bootstrap secret.' }, { status: 403 });
  }

  const user = await getActiveSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = bootstrapAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid bootstrap payload.' },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: grantedCount, error } = await supabase.rpc('bootstrap_initial_admin', {
    p_target_user_id: parsed.data.targetUserId,
    p_secret: providedSecret,
    p_reason: parsed.data.reason,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return NextResponse.json({ error: mapped.message, code: mapped.code }, { status: mapped.status });
  }

  return NextResponse.json({
    ok: true,
    targetUserId: parsed.data.targetUserId,
    grantedCapabilities: grantedCount,
  });
}
