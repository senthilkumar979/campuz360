import { describe, expect, it } from 'vitest';
import {
  canDecideRoomChange,
  changeRequestBadgeTone,
  changeRequestDecisionSchema,
  parseChangeRequestFilter,
  resolveChangeRequestStatus,
} from './change-requests';

describe('canDecideRoomChange', () => {
  it('returns false when user has no permissions', () => {
    expect(canDecideRoomChange([])).toBe(false);
  });

  it('returns false for resident and maintenance permissions without residence.admin', () => {
    expect(canDecideRoomChange(['residence.access', 'residence.maintenance', 'nexus.access'])).toBe(false);
  });

  it('returns true for residence.admin', () => {
    expect(canDecideRoomChange(['residence.access', 'residence.admin'])).toBe(true);
  });
});

describe('resolveChangeRequestStatus', () => {
  it('transitions pending requests to approved or rejected', () => {
    expect(resolveChangeRequestStatus('pending', 'approve')).toBe('approved');
    expect(resolveChangeRequestStatus('pending', 'reject')).toBe('rejected');
  });

  it('rejects transitions from finalized or unknown statuses', () => {
    expect(resolveChangeRequestStatus('approved', 'reject')).toBeNull();
    expect(resolveChangeRequestStatus('rejected', 'approve')).toBeNull();
    expect(resolveChangeRequestStatus('archived', 'approve')).toBeNull();
  });

  it('rejects invalid decision strings', () => {
    expect(resolveChangeRequestStatus('pending', 'pending')).toBeNull();
    expect(resolveChangeRequestStatus('pending', '')).toBeNull();
  });
});

describe('changeRequestDecisionSchema', () => {
  it('accepts a valid uuid and decision', () => {
    const parsed = changeRequestDecisionSchema.safeParse({
      requestId: '11111111-1111-4111-8111-111111111111',
      decision: 'approve',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects non-uuid ids and invalid decisions', () => {
    expect(changeRequestDecisionSchema.safeParse({ requestId: 'bad-id', decision: 'approve' }).success).toBe(false);
    expect(
      changeRequestDecisionSchema.safeParse({
        requestId: '11111111-1111-4111-8111-111111111111',
        decision: 'reset',
      }).success,
    ).toBe(false);
  });
});

describe('parseChangeRequestFilter', () => {
  it('defaults to pending unless explicitly set to all', () => {
    expect(parseChangeRequestFilter()).toBe('pending');
    expect(parseChangeRequestFilter('pending')).toBe('pending');
    expect(parseChangeRequestFilter('other')).toBe('pending');
    expect(parseChangeRequestFilter('all')).toBe('all');
  });
});

describe('changeRequestBadgeTone', () => {
  it('maps statuses to design system badge tones', () => {
    expect(changeRequestBadgeTone('approved')).toBe('success');
    expect(changeRequestBadgeTone('rejected')).toBe('accent');
    expect(changeRequestBadgeTone('pending')).toBe('warn');
    expect(changeRequestBadgeTone('unknown')).toBe('default');
  });
});
