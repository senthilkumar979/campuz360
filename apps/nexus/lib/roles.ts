import { MODULES } from '@campuz360/contracts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RoleRelation {
  key: string;
  name: string;
}

export interface OrgUnitRelation {
  name: string;
}

export interface RoleAssignmentRow {
  id: string;
  user_id: string;
  module_scope: string | null;
  org_unit_id: string | null;
  roles: RoleRelation | RoleRelation[] | null;
  org_units: OrgUnitRelation | OrgUnitRelation[] | null;
}

export interface FormattedRoleAssignment {
  id: string;
  roleKey: string;
  roleName: string;
  scopeLabel: string;
  isScoped: boolean;
}

export function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function formatModuleScope(moduleScope: string | null): string | null {
  const trimmed = moduleScope?.trim();
  if (!trimmed) return null;
  const matched = MODULES.find((m) => m.id === trimmed.toLowerCase());
  if (matched) return matched.name;
  if (UUID_PATTERN.test(trimmed)) return 'Scoped module';
  return trimmed;
}

export function formatAssignmentScope(
  moduleScope: string | null,
  orgUnitId: string | null,
  orgUnitName: string | null,
): string {
  const moduleLabel = formatModuleScope(moduleScope);
  const resolvedOrg = orgUnitName?.trim();
  const orgLabel =
    resolvedOrg && !UUID_PATTERN.test(resolvedOrg)
      ? resolvedOrg
      : orgUnitId
        ? 'Organization unit'
        : null;
  const parts = [moduleLabel, orgLabel].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(' · ') : 'Global';
}

export function groupAssignmentsByUser(
  rows: RoleAssignmentRow[],
): Map<string, FormattedRoleAssignment[]> {
  const grouped = new Map<string, FormattedRoleAssignment[]>();

  for (const row of rows) {
    const role = unwrapRelation(row.roles);
    const orgUnit = unwrapRelation(row.org_units);
    const roleKey = role?.key ?? 'unknown';
    const roleName = role?.name ?? (roleKey !== 'unknown' ? roleKey : 'Role');
    const scopeLabel = formatAssignmentScope(
      row.module_scope,
      row.org_unit_id,
      orgUnit?.name ?? null,
    );
    const isScoped = Boolean(row.module_scope?.trim() || row.org_unit_id);

    const existing = grouped.get(row.user_id) ?? [];
    existing.push({ id: row.id, roleKey, roleName, scopeLabel, isScoped });
    grouped.set(row.user_id, existing);
  }

  for (const assignments of grouped.values()) {
    assignments.sort(
      (a, b) =>
        a.roleName.localeCompare(b.roleName) ||
        a.scopeLabel.localeCompare(b.scopeLabel) ||
        a.id.localeCompare(b.id),
    );
  }

  return grouped;
}
