import { describe, expect, it } from 'vitest';
import { canManageEvent } from './event-auth';

describe('canManageEvent', () => {
  it('allows the event organizer', () => {
    expect(canManageEvent({ organizer_id: 'org-1' }, 'org-1', ['pulse.access'])).toBe(true);
  });

  it('allows a user with pulse.admin', () => {
    expect(canManageEvent({ organizer_id: 'org-1' }, 'admin-1', ['pulse.admin'])).toBe(true);
  });

  it('denies a non-organizer with only pulse.organize', () => {
    expect(
      canManageEvent({ organizer_id: 'org-1' }, 'other-org', ['pulse.access', 'pulse.organize']),
    ).toBe(false);
  });

  it('denies an ordinary student', () => {
    expect(canManageEvent({ organizer_id: 'org-1' }, 'student-1', ['pulse.access'])).toBe(false);
  });

  it('denies when the event is missing', () => {
    expect(canManageEvent(null, 'admin-1', ['pulse.admin'])).toBe(false);
  });
});
