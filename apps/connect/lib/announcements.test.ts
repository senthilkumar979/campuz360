import { describe, expect, it } from 'vitest';
import {
  buildAudienceSelectFilter,
  canPublishAnnouncement,
  canViewAnnouncement,
  mapConnectWriteError,
  validateAnnouncementInput,
  visibleAudiencesForUser,
} from './announcements';

function makeForm(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe('canPublishAnnouncement', () => {
  it('allows connect.announce and connect.admin only', () => {
    expect(canPublishAnnouncement(['connect.announce'])).toBe(true);
    expect(canPublishAnnouncement(['connect.admin'])).toBe(true);
    expect(canPublishAnnouncement(['connect.access'])).toBe(false);
    expect(canPublishAnnouncement([])).toBe(false);
  });
});

describe('validateAnnouncementInput', () => {
  it('accepts valid announcement and trims title', () => {
    const result = validateAnnouncementInput(
      makeForm({ title: '  Exam Schedule  ', content: '<p>Finals start Monday.</p>', audience: 'students' }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.title).toBe('Exam Schedule');
      expect(result.data.audience).toBe('students');
    }
  });

  it('rejects whitespace-only title and titles over 120 chars', () => {
    const blank = validateAnnouncementInput(
      makeForm({ title: '   ', content: 'Valid content here', audience: 'all' }),
    );
    expect(blank.ok).toBe(false);
    if (!blank.ok) expect(blank.error.description).toMatch(/at least 3/i);

    const tooLong = validateAnnouncementInput(
      makeForm({ title: 'A'.repeat(121), content: 'Valid content here', audience: 'all' }),
    );
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.error.description).toMatch(/120/);
  });

  it('rejects empty or whitespace-only rich-text HTML', () => {
    for (const blank of ['<p>&nbsp; </p>', '&nbsp; &nbsp;', '&#160;&#160;&#160;', '\u00a0\u00a0\u00a0', '   ']) {
      const result = validateAnnouncementInput(
        makeForm({ title: 'Campus update', content: blank, audience: 'all' }),
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.description).toMatch(/content/i);
    }

    const tooLongContent = validateAnnouncementInput(
      makeForm({ title: 'Campus update', content: 'X'.repeat(5001), audience: 'all' }),
    );
    expect(tooLongContent.ok).toBe(false);
    if (!tooLongContent.ok) expect(tooLongContent.error.description).toMatch(/5000/);
  });

  it('rejects invalid audience values', () => {
    const result = validateAnnouncementInput(
      makeForm({ title: 'Campus update', content: 'Valid content', audience: 'alumni' }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.description).toMatch(/audience/i);
  });
});

describe('mapConnectWriteError', () => {
  it('maps 42501 RLS errors to explicit permission denied copy', () => {
    expect(mapConnectWriteError({ code: '42501' }, 'publish')).toEqual({
      ok: false,
      title: 'Permission denied',
      description: 'You do not have permission to publish announcements.',
    });
    expect(mapConnectWriteError({ code: '42501' }, 'prefs')).toEqual({
      ok: false,
      title: 'Permission denied',
      description: 'You do not have permission to update these preferences.',
    });
  });

  it('returns fallback failure copy for other database errors', () => {
    expect(mapConnectWriteError({ code: '08006' }, 'publish').title).toBe('Could not publish');
    expect(mapConnectWriteError({ code: '08006' }, 'prefs').title).toBe('Could not save preferences');
  });
});

describe('announcement audience visibility helpers', () => {
  it('maps RBAC permissions to visible audiences', () => {
    expect(visibleAudiencesForUser(['connect.access'])).toEqual(['all']);
    expect(visibleAudiencesForUser(['connect.access', 'flow.leave.submit'])).toEqual(['all', 'students']);
    expect(visibleAudiencesForUser(['flow.leave.approve'])).toEqual(['all', 'staff']);
    expect(visibleAudiencesForUser(['connect.announce'])).toEqual(['all', 'staff']);
    expect(visibleAudiencesForUser(['connect.admin'])).toEqual(['all', 'students', 'staff']);
  });

  it('allows authors to always view their own notices and blocks mismatched audiences', () => {
    const staffNotice = { audience: 'staff', author_id: 'author-1' };
    expect(canViewAnnouncement(staffNotice, { userId: 'student-1', permissions: ['flow.leave.submit'] })).toBe(false);
    expect(canViewAnnouncement(staffNotice, { userId: 'staff-1', permissions: ['flow.leave.approve'] })).toBe(true);
    expect(canViewAnnouncement(staffNotice, { userId: 'author-1', permissions: ['connect.access'] })).toBe(true);

    const studentNotice = { audience: 'students', author_id: 'author-1' };
    expect(canViewAnnouncement(studentNotice, { userId: 'staff-1', permissions: ['connect.announce'] })).toBe(false);
    expect(canViewAnnouncement(studentNotice, { userId: 'author-1', permissions: ['connect.announce'] })).toBe(true);
    expect(canViewAnnouncement(studentNotice, { userId: 'admin-1', permissions: ['connect.admin'] })).toBe(true);
  });

  it('builds select filter for non-admins and returns null for connect.admin', () => {
    expect(buildAudienceSelectFilter('u-1', ['connect.admin'])).toBeNull();
    expect(buildAudienceSelectFilter('u-1', ['flow.leave.submit'])).toBe(
      'audience.in.(all,students),author_id.eq.u-1',
    );
    expect(buildAudienceSelectFilter('u-1', ['connect.access'])).toBe(
      'audience.in.(all),author_id.eq.u-1',
    );
  });
});
