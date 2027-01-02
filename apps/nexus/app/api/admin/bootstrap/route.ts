import { NextResponse } from 'next/server';
import { getSupabaseEnv } from '@campuz360/auth';
import { bootstrapAdminSchema } from '@/lib/admin-grants';
import {
  getActiveSessionUser,
  mapAdminRpcError,
  verifyBootstrapSecret,
} from '@/lib/admin-grants-server';

interface RpcErrorPayload {
  code?: string;
  message?: string;
}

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

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return NextResponse.json(
      {
        error:
          'Server bootstrap requires SUPABASE_SERVICE_ROLE_KEY, or execute bootstrap_initial_admin from the trusted Supabase SQL Editor.',
      },
      { status: 503 },
    );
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

  const { url } = getSupabaseEnv();
  const rpcResponse = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/bootstrap_initial_admin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify({
      p_target_user_id: parsed.data.targetUserId,
      p_secret: providedSecret,
      p_reason: parsed.data.reason,
    }),
  });

  if (!rpcResponse.ok) {
    let rpcError: RpcErrorPayload | null = null;
    try {
      rpcError = (await rpcResponse.json()) as RpcErrorPayload;
    } catch {
      rpcError = null;
    }
    const mapped = mapAdminRpcError(rpcError);
    return NextResponse.json({ error: mapped.message, code: mapped.code }, { status: mapped.status });
  }

  const grantedCount = (await rpcResponse.json()) as number;
  return NextResponse.json({
    ok: true,
    targetUserId: parsed.data.targetUserId,
    grantedCapabilities: grantedCount,
  });
}
