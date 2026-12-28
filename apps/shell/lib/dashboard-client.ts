import type { createClient } from '@campuz360/auth/server';
import type { Permission } from '@campuz360/contracts';

export type DashboardClient = Awaited<ReturnType<typeof createClient>>;

export function hasAnyPermission(permissions: readonly Permission[], keys: readonly Permission[]) {
  return keys.some((key) => permissions.includes(key));
}
