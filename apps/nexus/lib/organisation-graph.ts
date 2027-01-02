import type { DepartmentStatus, DepartmentType, LeadershipRole, ReportingParentType } from './organisation-schemas';

export interface CampusRecord { id: string; code: string; name: string; }
export interface CampusPerson { id: string; displayName: string; email: string | null; }
export interface DepartmentRecord {
  id: string; campusId: string; code: string; name: string; description: string;
  departmentType: DepartmentType; hasStudents: boolean; status: DepartmentStatus;
}
export interface ClassRecord {
  id: string; campusId: string; departmentId: string; code: string; name: string; status: DepartmentStatus;
}
export interface ReportingEdgeRecord {
  id: string; campusId: string; departmentId: string; parentType: ReportingParentType;
  parentDepartmentId: string | null; effectiveFrom: string; effectiveTo: string | null;
}
export interface LeadershipAssignmentRecord {
  id: string; campusId: string; departmentId: string; userId: string; roleKey: LeadershipRole;
  isPrimary: boolean; effectiveFrom: string; effectiveTo: string | null;
}
export interface NodePositionRecord { nodeKey: string; x: number; y: number; }
export interface OrganisationSnapshot {
  campus: CampusRecord; departments: DepartmentRecord[]; classes: ClassRecord[];
  reportingEdges: ReportingEdgeRecord[]; leadershipAssignments: LeadershipAssignmentRecord[];
  positions: NodePositionRecord[]; members: CampusPerson[];
}

export type OrgGraphNodeKind = 'principal' | 'dean' | 'department' | 'class';
export interface OrgGraphNode {
  key: string; kind: OrgGraphNodeKind; id: string; title: string; subtitle: string;
  x: number; y: number; status: DepartmentStatus; hasStudents?: boolean;
  departmentType?: DepartmentType; hodName?: string | null;
}
export interface OrgGraphEdge { fromKey: string; toKey: string; kind: 'reports' | 'contains'; }
export interface OrgGraph { nodes: OrgGraphNode[]; edges: OrgGraphEdge[]; }

export const PRINCIPAL_NODE_KEY = 'role:principal';
export const DEAN_NODE_KEY = 'role:dean';
export const deptNodeKey = (id: string) => `dept:${id}`;
export const classNodeKey = (id: string) => `class:${id}`;

export function activeReportingEdgeFor(edges: ReportingEdgeRecord[], departmentId: string) {
  return edges.find((edge) => edge.departmentId === departmentId && edge.effectiveTo === null) ?? null;
}

export function activePrimaryHodFor(assignments: LeadershipAssignmentRecord[], departmentId: string) {
  return (
    assignments.find(
      (row) => row.departmentId === departmentId && row.roleKey === 'hod' && row.isPrimary && row.effectiveTo === null,
    ) ?? null
  );
}

/** Returns true when linking departmentId -> parentDepartmentId would create a cycle. */
export function wouldCreateReportingCycle(
  edges: ReportingEdgeRecord[],
  departmentId: string,
  parentDepartmentId: string | null,
): boolean {
  if (!parentDepartmentId) return false;
  if (parentDepartmentId === departmentId) return true;
  const parentByDept = new Map<string, string>();
  for (const edge of edges) {
    if (edge.effectiveTo === null && edge.parentType === 'department' && edge.parentDepartmentId) {
      parentByDept.set(edge.departmentId, edge.parentDepartmentId);
    }
  }
  const visited = new Set<string>([departmentId]);
  let cursor: string | undefined = parentDepartmentId;
  while (cursor) {
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = parentByDept.get(cursor);
  }
  return false;
}

/** Returns human-readable ancestor chain from Principal/Dean down to a department. */
export function getReportingPath(snapshot: OrganisationSnapshot, departmentId: string): string[] {
  const deptById = new Map(snapshot.departments.map((d) => [d.id, d]));
  const chain: string[] = [];
  const visited = new Set<string>();
  let cursor: string | null = departmentId;
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const dept = deptById.get(cursor);
    if (!dept) break;
    chain.unshift(`${dept.name} (${dept.code})`);
    const edge = activeReportingEdgeFor(snapshot.reportingEdges, cursor);
    if (!edge || edge.parentType === 'principal') { chain.unshift('Principal'); break; }
    if (edge.parentType === 'dean') { chain.unshift('Principal', 'Dean'); break; }
    cursor = edge.parentDepartmentId;
  }
  return chain;
}

export function autoLayoutNodes(nodes: OrgGraphNode[], edges: OrgGraphEdge[]): Map<string, { x: number; y: number }> {
  const coords = new Map<string, { x: number; y: number }>();
  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  for (const edge of edges) {
    const list = children.get(edge.fromKey) ?? [];
    list.push(edge.toKey);
    children.set(edge.fromKey, list);
    hasParent.add(edge.toKey);
  }
  const byLevel = new Map<number, string[]>();
  const placed = new Set<string>();
  const queue: Array<{ key: string; level: number }> = nodes
    .filter((n) => !hasParent.has(n.key))
    .map((n) => ({ key: n.key, level: n.kind === 'principal' ? 0 : n.kind === 'dean' ? 1 : 2 }));
  while (queue.length > 0) {
    const item = queue.shift()!;
    if (placed.has(item.key)) continue;
    placed.add(item.key);
    const row = byLevel.get(item.level) ?? [];
    row.push(item.key);
    byLevel.set(item.level, row);
    for (const nextKey of children.get(item.key) ?? []) queue.push({ key: nextKey, level: item.level + 1 });
  }
  for (const [level, keys] of [...byLevel.entries()].sort((a, b) => a[0] - b[0])) {
    keys.forEach((key, idx) => coords.set(key, { x: 60 + idx * 250, y: 40 + level * 165 }));
  }
  return coords;
}

export function buildOrgGraph(snapshot: OrganisationSnapshot): OrgGraph {
  const memberById = new Map(snapshot.members.map((m) => [m.id, m.displayName]));
  const savedPos = new Map(snapshot.positions.map((p) => [p.nodeKey, { x: p.x, y: p.y }]));
  const hasDeanEdge = snapshot.reportingEdges.some((e) => e.effectiveTo === null && e.parentType === 'dean');

  const nodes: OrgGraphNode[] = [
    { key: PRINCIPAL_NODE_KEY, kind: 'principal', id: 'principal', title: 'Principal', subtitle: snapshot.campus.name, x: 0, y: 0, status: 'active' },
  ];
  const edges: OrgGraphEdge[] = [];
  if (hasDeanEdge) {
    nodes.push({ key: DEAN_NODE_KEY, kind: 'dean', id: 'dean', title: 'Dean', subtitle: 'Academic & reporting lead', x: 0, y: 0, status: 'active' });
    edges.push({ fromKey: PRINCIPAL_NODE_KEY, toKey: DEAN_NODE_KEY, kind: 'reports' });
  }
  for (const dept of snapshot.departments) {
    const hod = activePrimaryHodFor(snapshot.leadershipAssignments, dept.id);
    const key = deptNodeKey(dept.id);
    nodes.push({
      key, kind: 'department', id: dept.id, title: dept.name, subtitle: dept.code, x: 0, y: 0,
      status: dept.status, hasStudents: dept.hasStudents, departmentType: dept.departmentType,
      hodName: hod ? (memberById.get(hod.userId) ?? 'Assigned HoD') : null,
    });
    const edge = activeReportingEdgeFor(snapshot.reportingEdges, dept.id);
    if (!edge || edge.parentType === 'principal') edges.push({ fromKey: PRINCIPAL_NODE_KEY, toKey: key, kind: 'reports' });
    else if (edge.parentType === 'dean') edges.push({ fromKey: DEAN_NODE_KEY, toKey: key, kind: 'reports' });
    else if (edge.parentDepartmentId) edges.push({ fromKey: deptNodeKey(edge.parentDepartmentId), toKey: key, kind: 'reports' });
  }
  for (const cls of snapshot.classes) {
    const key = classNodeKey(cls.id);
    nodes.push({ key, kind: 'class', id: cls.id, title: cls.name, subtitle: cls.code, x: 0, y: 0, status: cls.status });
    edges.push({ fromKey: deptNodeKey(cls.departmentId), toKey: key, kind: 'contains' });
  }
  const fallback = autoLayoutNodes(nodes, edges);
  for (const node of nodes) {
    const pos = savedPos.get(node.key) ?? fallback.get(node.key) ?? { x: 60, y: 40 };
    node.x = pos.x;
    node.y = pos.y;
  }
  return { nodes, edges };
}

export function filterGraphNodes(nodes: OrgGraphNode[], rawQuery: string): Set<string> {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return new Set(nodes.map((n) => n.key));
  return new Set(
    nodes
      .filter((n) => `${n.title} ${n.subtitle} ${n.hodName ?? ''} ${n.departmentType ?? ''}`.toLowerCase().includes(query))
      .map((n) => n.key),
  );
}
