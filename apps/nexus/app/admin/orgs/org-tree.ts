export interface OrgMemberProfile {
  id: string;
  display_name: string | null;
  email: string | null;
}

export interface OrgMembershipRecord {
  id: string;
  user_id: string;
  created_at: string;
  profiles: OrgMemberProfile | OrgMemberProfile[] | null;
}

export interface OrgUnitRecord {
  id: string;
  name: string;
  parent_id: string | null;
  created_at: string;
  org_memberships?: OrgMembershipRecord[] | null;
}

export interface NormalizedOrgMember {
  id: string;
  userId: string;
  displayName: string;
  email: string | null;
  createdAt: string;
}

export interface OrgTreeNode {
  org: OrgUnitRecord;
  parentName: string | null;
  members: NormalizedOrgMember[];
  children: OrgTreeNode[];
}

export interface FlatOrgNode {
  org: OrgUnitRecord;
  depth: number;
  parentName: string | null;
  members: NormalizedOrgMember[];
}

function compareNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: 'base' });
}

export function formatProfileLabel(
  profile: OrgMemberProfile | null,
  fallbackId: string,
): string {
  const trimmedName = profile?.display_name?.trim();
  if (trimmedName) return trimmedName;
  if (profile?.email) return profile.email;
  return `User ${fallbackId.slice(0, 8)}`;
}

export function normalizeOrgMembers(memberships?: OrgMembershipRecord[] | null): NormalizedOrgMember[] {
  if (!memberships?.length) return [];

  return memberships
    .map((membership) => {
      const profile = Array.isArray(membership.profiles)
        ? (membership.profiles[0] ?? null)
        : membership.profiles;

      return {
        id: membership.id,
        userId: membership.user_id,
        displayName: formatProfileLabel(profile, membership.user_id),
        email: profile?.email ?? null,
        createdAt: membership.created_at,
      };
    })
    .sort((a, b) => compareNames(a.displayName, b.displayName));
}

export function buildOrgTree(units: OrgUnitRecord[]): OrgTreeNode[] {
  const byId = new Map<string, OrgUnitRecord>();
  const childrenByParent = new Map<string | null, OrgUnitRecord[]>();

  for (const unit of units) {
    byId.set(unit.id, unit);
  }

  for (const unit of units) {
    const hasValidParent =
      unit.parent_id !== null && unit.parent_id !== unit.id && byId.has(unit.parent_id);
    const key = hasValidParent ? unit.parent_id : null;
    const siblings = childrenByParent.get(key) ?? [];
    siblings.push(unit);
    childrenByParent.set(key, siblings);
  }

  const visited = new Set<string>();

  const buildBranch = (unit: OrgUnitRecord, parentName: string | null): OrgTreeNode => {
    visited.add(unit.id);
    const children = (childrenByParent.get(unit.id) ?? [])
      .filter((child) => !visited.has(child.id))
      .sort((a, b) => compareNames(a.name, b.name))
      .map((child) => buildBranch(child, unit.name));

    return {
      org: unit,
      parentName,
      members: normalizeOrgMembers(unit.org_memberships),
      children,
    };
  };

  const roots = (childrenByParent.get(null) ?? [])
    .sort((a, b) => compareNames(a.name, b.name))
    .map((root) => buildBranch(root, null));

  // Defensively surface any nodes trapped in a corrupted cycle as roots.
  const remaining = units
    .filter((unit) => !visited.has(unit.id))
    .sort((a, b) => compareNames(a.name, b.name));
  for (const orphan of remaining) {
    if (!visited.has(orphan.id)) {
      roots.push(buildBranch(orphan, null));
    }
  }

  return roots;
}

export function flattenOrgTree(nodes: OrgTreeNode[], depth = 0): FlatOrgNode[] {
  const flat: FlatOrgNode[] = [];

  for (const node of nodes) {
    flat.push({
      org: node.org,
      depth,
      parentName: node.parentName,
      members: node.members,
    });
    if (node.children.length > 0) {
      flat.push(...flattenOrgTree(node.children, depth + 1));
    }
  }

  return flat;
}
