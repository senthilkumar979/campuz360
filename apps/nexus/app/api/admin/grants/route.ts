import { NextResponse } from 'next/server';
import { grantAdminSchema } from '@/lib/admin-grants';
import {
  listAdminGrants,
  mapAdminRpcError,
  recordAdminSecurityRead,
  requireAdminCapability,
} from '@/lib/admin-grants-server';

export async function GET() {
  const auth = await requireAdminCapability(['manage_admins', 'view_security_audit']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { data, error } = await listAdminGrants(auth.supabase);
  if (error) {
    return NextResponse.json({ error: 'Unable to load admin grants.' }, { status: 500 });
  }

  await recordAdminSecurityRead(auth.supabase, 'api.admin.grants.list', { count: data.length });
  return NextResponse.json({ grants: data, capabilities: auth.capabilities });
}

export async function POST(request: Request) {
  const auth = await requireAdminCapability('manage_admins');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = grantAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid grant request.' },
      { status: 400 },
    );
  }

  if (parsed.data.granteeId === auth.user.id) {
    return NextResponse.json(
      { error: 'You cannot grant admin capabilities to yourself.' },
      { status: 403 },
    );
  }

  const { data: grantId, error } = await auth.supabase.rpc('grant_admin_capability', {
    p_grantee_id: parsed.data.granteeId,
    p_capability: parsed.data.capability,
    p_reason: parsed.data.reason,
    p_campus_scope: parsed.data.campusScope,
    p_valid_from: parsed.data.validFrom ?? new Date().toISOString(),
    p_valid_to: parsed.data.validTo,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return NextResponse.json({ error: mapped.message, code: mapped.code }, { status: mapped.status });
  }

  return NextResponse.json({ id: grantId }, { status: 201 });
}
