import { describe, expect, it } from 'vitest';
import {
  assignMemberSchema,
  createOrgSchema,
  getOrgErrorMessage,
  getOrgSuccessFlash,
  removeMemberSchema,
} from './org-schemas';
import {
  buildOrgTree,
  flattenOrgTree,
  formatProfileLabel,
  normalizeOrgMembers,
  type OrgUnitRecord,
} from './org-tree';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';
const UUID_4 = '44444444-4444-4444-8444-444444444444';

function makeUnit(overrides: Partial<OrgUnitRecord> & Pick<OrgUnitRecord, 'id' | 'name'>): OrgUnitRecord {
  return {
    parent_id: null,
    created_at: '2026-01-01T00:00:00.000Z',
    org_memberships: [],
    ...overrides,
  };
}

describe('org hierarchy tree helpers', () => {
  it('builds and flattens a multi-level sorted tree with parent labels', () => {
    const units: OrgUnitRecord[] = [
      makeUnit({ id: UUID_3, name: 'AI Lab', parent_id: UUID_2 }),
      makeUnit({ id: UUID_1, name: 'Engineering' }),
      makeUnit({ id: UUID_4, name: 'Arts' }),
      makeUnit({ id: UUID_2, name: 'Computer Science', parent_id: UUID_1 }),
    ];

    const flat = flattenOrgTree(buildOrgTree(units));

    expect(flat.map((n) => ({ name: n.org.name, depth: n.depth, parentName: n.parentName }))).toEqual([
      { name: 'Arts', depth: 0, parentName: null },
      { name: 'Engineering', depth: 0, parentName: null },
      { name: 'Computer Science', depth: 1, parentName: 'Engineering' },
      { name: 'AI Lab', depth: 2, parentName: 'Computer Science' },
    ]);
  });

  it('promotes orphan units with missing parents safely to root', () => {
    const flat = flattenOrgTree(
      buildOrgTree([makeUnit({ id: UUID_1, name: 'Orphan Unit', parent_id: UUID_2 })]),
    );

    expect(flat).toHaveLength(1);
    expect(flat[0]?.depth).toBe(0);
    expect(flat[0]?.parentName).toBeNull();
  });

  it('handles self-referential and cyclic data without hanging', () => {
    const units: OrgUnitRecord[] = [
      makeUnit({ id: UUID_1, name: 'Self', parent_id: UUID_1 }),
      makeUnit({ id: UUID_2, name: 'Cycle A', parent_id: UUID_3 }),
      makeUnit({ id: UUID_3, name: 'Cycle B', parent_id: UUID_2 }),
    ];

    const flat = flattenOrgTree(buildOrgTree(units));
    expect(flat.map((n) => n.org.id).sort()).toEqual([UUID_1, UUID_2, UUID_3].sort());
  });

  it('normalizes and sorts member records from object or array profile joins', () => {
    const members = normalizeOrgMembers([
      {
        id: UUID_1,
        user_id: UUID_3,
        created_at: '2026-01-02T00:00:00.000Z',
        profiles: [{ id: UUID_3, display_name: 'Zara Khan', email: 'zara@campus.edu' }],
      },
      {
        id: UUID_2,
        user_id: UUID_4,
        created_at: '2026-01-01T00:00:00.000Z',
        profiles: { id: UUID_4, display_name: '   ', email: 'alex@campus.edu' },
      },
    ]);

    expect(members.map((m) => m.displayName)).toEqual(['alex@campus.edu', 'Zara Khan']);
  });

  it('formats profile labels with display name, email, and ID fallbacks', () => {
    expect(formatProfileLabel({ id: UUID_1, display_name: ' Priya ', email: 'p@campus.edu' }, UUID_1)).toBe('Priya');
    expect(formatProfileLabel({ id: UUID_1, display_name: '   ', email: 'p@campus.edu' }, UUID_1)).toBe('p@campus.edu');
    expect(formatProfileLabel(null, UUID_1)).toBe(`User ${UUID_1.slice(0, 8)}`);
  });
});

describe('org schemas and feedback maps', () => {
  it('accepts root unit creation with blank parentId transformed to null', () => {
    const result = createOrgSchema.safeParse({ name: '  Engineering  ', parentId: '' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ name: 'Engineering', parentId: null });
    }
  });

  it('accepts child unit creation with valid UUID parentId', () => {
    const result = createOrgSchema.safeParse({ name: 'Robotics', parentId: UUID_1 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.parentId).toBe(UUID_1);
    }
  });

  it('rejects invalid unit names and malformed parent UUIDs', () => {
    expect(createOrgSchema.safeParse({ name: 'A', parentId: '' }).success).toBe(false);
    expect(createOrgSchema.safeParse({ name: 'Robotics', parentId: 'not-a-uuid' }).success).toBe(false);
  });

  it('validates assign and remove membership payloads', () => {
    expect(assignMemberSchema.safeParse({ orgId: UUID_1, userId: UUID_2 }).success).toBe(true);
    expect(assignMemberSchema.safeParse({ orgId: 'bad', userId: UUID_2 }).success).toBe(false);
    expect(removeMemberSchema.safeParse({ membershipId: UUID_3, orgId: UUID_1 }).success).toBe(true);
    expect(removeMemberSchema.safeParse({ membershipId: UUID_3, orgId: '' }).success).toBe(false);
  });

  it('returns only known static messages for query and flash codes', () => {
    expect(getOrgErrorMessage('duplicate_member')).toMatch(/already a member/i);
    expect(getOrgErrorMessage('<script>alert(1)</script>')).toBeNull();
    expect(getOrgSuccessFlash('member_removed:123')).toEqual({
      message: 'Member removed from unit.',
      nonce: '123',
    });
    expect(getOrgSuccessFlash('unknown:123')).toBeNull();
  });
});
