import { describe, expect, it } from 'vitest';
import {
  buildProfileMap,
  collectProfileIds,
  formatAuditAction,
  formatAuditEvent,
  formatAuditTimestamp,
  summarizeAuditMeta,
  type AuditEventRow,
} from './audit';

describe('audit helpers', () => {
  it('resolves actor and target display names when matching profiles exist', () => {
    const event: AuditEventRow = {
      id: 'evt-1',
      action: 'role.grant',
      created_at: '2026-11-15T10:30:00.000Z',
      actor_id: 'user-1',
      target_id: 'user-2',
      meta: { roleId: 'role-admin', moduleScope: 'flow' },
    };

    const ids = collectProfileIds([event]);
    expect(ids).toEqual(['user-1', 'user-2']);

    const profileMap = buildProfileMap([
      { id: 'user-1', display_name: 'Alice Admin' },
      { id: 'user-2', display_name: 'Bob Student' },
    ]);

    const formatted = formatAuditEvent(event, profileMap);
    expect(formatted.actionLabel).toBe('Role granted');
    expect(formatted.tone).toBe('success');
    expect(formatted.actorName).toBe('Alice Admin');
    expect(formatted.targetName).toBe('Bob Student');
    expect(formatted.metaSummary).toBe('roleId: role-admin · moduleScope: flow');
    expect(formatted.metaJson).toContain('"moduleScope": "flow"');
  });

  it('handles null, missing, and blank profile names gracefully', () => {
    const profileMap = buildProfileMap([
      { id: 'user-blank', display_name: '   ' },
      { id: 'user-null', display_name: null },
    ]);

    const systemEvent = formatAuditEvent(
      {
        id: 'evt-2',
        action: 'user.suspend',
        created_at: '2026-11-15T12:00:00.000Z',
        actor_id: null,
        target_id: null,
        meta: {},
      },
      profileMap,
    );
    expect(systemEvent.actorName).toBe('System');
    expect(systemEvent.targetName).toBeNull();
    expect(systemEvent.metaSummary).toBeNull();
    expect(systemEvent.metaJson).toBeNull();

    const missingProfilesEvent = formatAuditEvent(
      {
        id: 'evt-3',
        action: 'custom.event',
        created_at: '2026-11-15T12:00:00.000Z',
        actor_id: 'user-blank',
        target_id: 'user-missing',
        meta: null,
      },
      profileMap,
    );
    expect(missingProfilesEvent.actorName).toBe('Unknown user');
    expect(missingProfilesEvent.targetName).toBe('Unknown user');
    expect(missingProfilesEvent.actionLabel).toBe('custom.event');
    expect(missingProfilesEvent.tone).toBe('default');
  });

  it('formats timestamps consistently and handles invalid dates', () => {
    expect(formatAuditTimestamp('2026-11-15T10:30:00.000Z')).toContain('2026');
    expect(formatAuditTimestamp('2026-11-15T10:30:00.000Z')).toMatch(/IST$/);
    expect(formatAuditTimestamp('not-a-date')).toBe('not-a-date');
  });

  it('summarizes arbitrary metadata safely without HTML interpretation', () => {
    const result = summarizeAuditMeta({
      note: '<script>alert(1)</script>',
      count: 3,
      empty: null,
    });
    expect(result.summary).toBe('note: <script>alert(1)</script> · count: 3');
    expect(result.json).toContain('"<script>alert(1)</script>"');

    expect(summarizeAuditMeta({})).toEqual({ summary: null, json: null });
    expect(summarizeAuditMeta([])).toEqual({ summary: null, json: null });
    expect(summarizeAuditMeta({ onlyNull: null })).toEqual({
      summary: 'Details available',
      json: '{\n  "onlyNull": null\n}',
    });
  });

  it('maps role.revoke to a readable warning label and preserves revoke metadata', () => {
    expect(formatAuditAction('role.revoke')).toEqual({ label: 'Role revoked', tone: 'warn' });

    const profileMap = buildProfileMap([
      { id: 'user-1', display_name: 'Alice Admin' },
      { id: 'user-2', display_name: 'Bob Staff' },
    ]);
    const formatted = formatAuditEvent(
      {
        id: 'evt-revoke',
        action: 'role.revoke',
        created_at: '2026-12-28T10:30:00.000Z',
        actor_id: 'user-1',
        target_id: 'user-2',
        meta: {
          userRoleId: 'ur-1',
          roleId: 'role-mod',
          roleKey: 'module_admin',
          moduleScope: 'flow',
          orgUnitId: null,
        },
      },
      profileMap,
    );
    expect(formatted.actionLabel).toBe('Role revoked');
    expect(formatted.tone).toBe('warn');
    expect(formatted.actorName).toBe('Alice Admin');
    expect(formatted.targetName).toBe('Bob Staff');
    expect(formatted.metaSummary).toBe('userRoleId: ur-1 · roleId: role-mod · roleKey: module_admin · moduleScope: flow');
  });

  it('handles unknown or empty action strings', () => {
    expect(formatAuditAction('org.assign')).toEqual({ label: 'org.assign', tone: 'default' });
    expect(formatAuditAction('')).toEqual({ label: 'Unknown action', tone: 'default' });
  });
});
