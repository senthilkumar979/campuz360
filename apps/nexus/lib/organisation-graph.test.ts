import { describe, expect, it } from 'vitest';
import {
  PRINCIPAL_NODE_KEY,
  buildOrgGraph,
  filterGraphNodes,
  getReportingPath,
  wouldCreateReportingCycle,
  type OrganisationSnapshot,
} from './organisation-graph';
import { departmentCreateSchema, reportingEdgeSchema } from './organisation-schemas';
import { nexusNav } from './nav';

const CAMPUS_ID = '11111111-1111-4111-8111-111111111111';
const DEPT_A = '22222222-2222-4222-8222-222222222222';
const DEPT_B = '33333333-3333-4333-8333-333333333333';
const DEPT_C = '44444444-4444-4444-8444-444444444444';
const CLASS_1 = '55555555-5555-4555-8555-555555555555';
const USER_HOD = '66666666-6666-4666-8666-666666666666';

function makeSnapshot(): OrganisationSnapshot {
  return {
    campus: { id: CAMPUS_ID, code: 'MAIN', name: 'Main Campus' },
    departments: [
      { id: DEPT_A, campusId: CAMPUS_ID, code: 'PAT', name: 'Placement & Training', description: '', departmentType: 'administrative', hasStudents: false, status: 'active' },
      { id: DEPT_B, campusId: CAMPUS_ID, code: 'LIB', name: 'Library', description: '', departmentType: 'support', hasStudents: false, status: 'active' },
      { id: DEPT_C, campusId: CAMPUS_ID, code: 'CSE', name: 'Computer Science', description: '', departmentType: 'academic', hasStudents: true, status: 'active' },
    ],
    classes: [{ id: CLASS_1, campusId: CAMPUS_ID, departmentId: DEPT_C, code: 'CSE-A', name: 'CSE Year 1 A', status: 'active' }],
    reportingEdges: [
      { id: 'e1', campusId: CAMPUS_ID, departmentId: DEPT_A, parentType: 'principal', parentDepartmentId: null, effectiveFrom: '2026-01-01', effectiveTo: null },
      { id: 'e2', campusId: CAMPUS_ID, departmentId: DEPT_B, parentType: 'dean', parentDepartmentId: null, effectiveFrom: '2026-01-01', effectiveTo: null },
      { id: 'e3', campusId: CAMPUS_ID, departmentId: DEPT_C, parentType: 'department', parentDepartmentId: DEPT_B, effectiveFrom: '2026-01-01', effectiveTo: null },
    ],
    leadershipAssignments: [
      { id: 'l1', campusId: CAMPUS_ID, departmentId: DEPT_C, userId: USER_HOD, roleKey: 'hod', isPrimary: true, effectiveFrom: '2026-01-01', effectiveTo: null },
    ],
    positions: [],
    members: [{ id: USER_HOD, displayName: 'Dr. Kavya', email: 'kavya@example.edu' }],
  };
}

describe('organisation schemas', () => {
  it('accepts non-student-facing departments like Placement & Training, Library, Administration', () => {
    for (const [code, name, departmentType] of [
      ['pat', 'Placement & Training', 'administrative'],
      ['lib', 'Library', 'support'],
      ['adm', 'Administration', 'administrative'],
    ] as const) {
      const parsed = departmentCreateSchema.parse({ code, name, departmentType, hasStudents: false, parentType: 'principal' });
      expect(parsed.code).toBe(code.toUpperCase());
      expect(parsed.hasStudents).toBe(false);
    }
  });

  it('rejects self-referencing reporting edges and mismatched parent fields', () => {
    expect(reportingEdgeSchema.safeParse({ departmentId: DEPT_A, parentType: 'department', parentDepartmentId: DEPT_A }).success).toBe(false);
    expect(reportingEdgeSchema.safeParse({ departmentId: DEPT_A, parentType: 'department' }).success).toBe(false);
    expect(reportingEdgeSchema.safeParse({ departmentId: DEPT_A, parentType: 'principal', parentDepartmentId: DEPT_B }).success).toBe(false);
  });
});

describe('organisation graph helpers', () => {
  it('detects direct and multi-hop reporting cycles', () => {
    const edges = [
      { id: 'e1', campusId: CAMPUS_ID, departmentId: DEPT_B, parentType: 'department' as const, parentDepartmentId: DEPT_A, effectiveFrom: '2026-01-01', effectiveTo: null },
      { id: 'e2', campusId: CAMPUS_ID, departmentId: DEPT_C, parentType: 'department' as const, parentDepartmentId: DEPT_B, effectiveFrom: '2026-01-01', effectiveTo: null },
    ];
    expect(wouldCreateReportingCycle(edges, DEPT_A, DEPT_A)).toBe(true);
    expect(wouldCreateReportingCycle(edges, DEPT_A, DEPT_C)).toBe(true);
    expect(wouldCreateReportingCycle(edges, DEPT_C, DEPT_A)).toBe(false);
  });

  it('builds Principal, Dean, Department, HoD, and Class nodes with explicit hasStudents', () => {
    const graph = buildOrgGraph(makeSnapshot());
    expect(graph.nodes.some((n) => n.key === PRINCIPAL_NODE_KEY)).toBe(true);
    expect(graph.nodes.some((n) => n.kind === 'dean')).toBe(true);
    const pat = graph.nodes.find((n) => n.subtitle === 'PAT');
    const cse = graph.nodes.find((n) => n.subtitle === 'CSE');
    expect(pat?.hasStudents).toBe(false);
    expect(cse?.hasStudents).toBe(true);
    expect(cse?.hodName).toBe('Dr. Kavya');
    expect(graph.edges.some((e) => e.kind === 'contains' && e.toKey === `class:${CLASS_1}`)).toBe(true);
  });

  it('omits Dean node when every department reports directly to Principal', () => {
    const snapshot = makeSnapshot();
    snapshot.reportingEdges = snapshot.reportingEdges.map((e) => ({ ...e, parentType: 'principal', parentDepartmentId: null }));
    const graph = buildOrgGraph(snapshot);
    expect(graph.nodes.some((n) => n.kind === 'dean')).toBe(false);
  });

  it('resolves reporting paths and filters nodes by search query', () => {
    const snapshot = makeSnapshot();
    expect(getReportingPath(snapshot, DEPT_A)).toEqual(['Principal', 'Placement & Training (PAT)']);
    expect(getReportingPath(snapshot, DEPT_C)).toEqual(['Principal', 'Dean', 'Library (LIB)', 'Computer Science (CSE)']);
    const graph = buildOrgGraph(snapshot);
    const matches = filterGraphNodes(graph.nodes, 'kavya');
    expect(matches.has(`dept:${DEPT_C}`)).toBe(true);
    expect(matches.has(`dept:${DEPT_A}`)).toBe(false);
  });

  it('gates Organisation and Reporting nav links strictly on organisation.manage', () => {
    const adminWithoutOrg = nexusNav(['nexus.admin']);
    expect(adminWithoutOrg.some((item) => item.href === '/nexus/organisation/builder')).toBe(false);
    expect(adminWithoutOrg.some((item) => item.href === '/nexus/organisation/people')).toBe(false);

    const orgManager = nexusNav(['organisation.manage']);
    expect(orgManager.some((item) => item.href === '/nexus/organisation/builder')).toBe(true);
    expect(orgManager.some((item) => item.href === '/nexus/organisation/people')).toBe(true);
  });
});
