import { formatCampusDateTime } from '@campuz360/ui';

export type AuditTone = 'default' | 'success' | 'warn' | 'accent';

export interface AuditEventRow {
  id: string;
  action: string;
  created_at: string;
  actor_id: string | null;
  target_id: string | null;
  meta: unknown;
}

export interface ProfileRow {
  id: string;
  display_name: string | null;
}

export interface FormattedAuditEvent {
  id: string;
  action: string;
  actionLabel: string;
  tone: AuditTone;
  timestamp: string;
  createdAtIso: string;
  actorName: string;
  targetName: string | null;
  metaSummary: string | null;
  metaJson: string | null;
}

const ACTION_META: Record<string, { label: string; tone: AuditTone }> = {
  'role.grant': { label: 'Role granted', tone: 'success' },
  'role.revoke': { label: 'Role revoked', tone: 'warn' },
  'user.suspend': { label: 'User suspended', tone: 'warn' },
  'admin.grant': { label: 'Admin capability granted', tone: 'accent' },
  'admin.revoke': { label: 'Admin capability revoked', tone: 'warn' },
  'admin.bootstrap': { label: 'Initial admin bootstrapped', tone: 'accent' },
  'admin.security.read': { label: 'Security config viewed', tone: 'default' },
  'student.class.assign': { label: 'Student assigned', tone: 'success' },
  'student.class.transfer': { label: 'Student transferred', tone: 'accent' },
  'student.class.bulk_assign': { label: 'Bulk placement committed', tone: 'success' },
};

/** Map raw action keys to readable labels and badge tones. */
export function formatAuditAction(action: string): { label: string; tone: AuditTone } {
  return ACTION_META[action] ?? { label: action || 'Unknown action', tone: 'default' };
}
/** Format an ISO timestamp consistently in IST. */
export function formatAuditTimestamp(iso: string): string {
  return formatCampusDateTime(iso, iso);
}
/** Collect unique non-empty profile IDs referenced as actor or target. */
export function collectProfileIds(events: AuditEventRow[]): string[] {
  const ids = new Set<string>();
  for (const event of events) {
    if (event.actor_id) ids.add(event.actor_id);
    if (event.target_id) ids.add(event.target_id);
  }
  return [...ids];
}

/** Build a lookup map from profile ID to trimmed display name. */
export function buildProfileMap(profiles: ProfileRow[] | null | undefined): Map<string, string> {
  const map = new Map<string, string>();
  for (const profile of profiles ?? []) {
    const name = profile.display_name?.trim();
    if (name) map.set(profile.id, name);
  }
  return map;
}
/** Resolve a profile ID to a display name, falling back cleanly when null or missing. */
export function resolveProfileName(
  id: string | null | undefined,
  profileMap: Map<string, string>,
  nullLabel: string,
): string {
  if (!id) return nullLabel;
  return profileMap.get(id) ?? 'Unknown user';
}

function safeJsonStringify(value: unknown): string | null {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function formatMetaValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `[${value.length} items]`;
  if (value && typeof value === 'object') return '{...}';
  return String(value);
}

/** Produce a concise plain-text summary and pretty JSON view for untrusted audit metadata. */
export function summarizeAuditMeta(meta: unknown): {
  summary: string | null;
  json: string | null;
} {
  if (meta === null || meta === undefined) return { summary: null, json: null };

  if (Array.isArray(meta)) {
    if (meta.length === 0) return { summary: null, json: null };
    return {
      summary: `${meta.length} ${meta.length === 1 ? 'item' : 'items'}`,
      json: safeJsonStringify(meta),
    };
  }

  if (typeof meta === 'object') {
    const entries = Object.entries(meta as Record<string, unknown>).filter(
      ([, v]) => v !== undefined,
    );
    if (entries.length === 0) return { summary: null, json: null };

    const meaningful = entries.filter(([, v]) => v !== null && v !== '');
    const parts = meaningful.slice(0, 4).map(([k, v]) => `${k}: ${formatMetaValue(v)}`);
    const suffix = meaningful.length > 4 ? ` (+${meaningful.length - 4} more)` : '';
    return {
      summary: parts.length > 0 ? `${parts.join(' · ')}${suffix}` : 'Details available',
      json: safeJsonStringify(meta),
    };
  }

  const text = String(meta).trim();
  if (!text) return { summary: null, json: null };
  return { summary: text, json: safeJsonStringify(meta) };
}
/** Format an audit_events row with resolved actor/target names and safe metadata. */
export function formatAuditEvent(
  event: AuditEventRow,
  profileMap: Map<string, string>,
): FormattedAuditEvent {
  const { label, tone } = formatAuditAction(event.action);
  const { summary, json } = summarizeAuditMeta(event.meta);

  return {
    id: event.id,
    action: event.action,
    actionLabel: label,
    tone,
    timestamp: formatAuditTimestamp(event.created_at),
    createdAtIso: event.created_at,
    actorName: resolveProfileName(event.actor_id, profileMap, 'System'),
    targetName: event.target_id ? resolveProfileName(event.target_id, profileMap, '') : null,
    metaSummary: summary,
    metaJson: json,
  };
}
