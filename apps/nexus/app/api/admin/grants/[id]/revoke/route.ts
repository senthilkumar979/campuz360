import { NextResponse } from 'next/server';
import { revokeAdminSchema } from '@/lib/admin-grants';
import { mapAdminRpcError, requireAdminCapability } from '@/lib/admin-grants-server';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminCapability('manage_admins');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const payload = body && typeof body === 'object' ? { ...(body as Record<string, unknown>), grantId: id } : { grantId: id };
  const parsed = revokeAdminSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid revocation request.' },
      { status: 400 },
    );
  }

  const { data: revokedId, error } = await auth.supabase.rpc('revoke_admin_capability', {
    p_grant_id: parsed.data.grantId,
    p_reason: parsed.data.reason,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return NextResponse.json({ error: mapped.message, code: mapped.code }, { status: mapped.status });
  }

  return NextResponse.json({ id: revokedId, status: 'revoked' });
}
