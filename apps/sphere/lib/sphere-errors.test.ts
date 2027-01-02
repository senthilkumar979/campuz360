import { communityCreateSchema } from '@campuz360/contracts';
import { describe, expect, it } from 'vitest';
import {
  existingMembershipMessage,
  formatCommunityValidationError,
  mapSphereDbError,
  parseCommunityId,
} from './sphere-errors';

describe('parseCommunityId', () => {
  it('returns trimmed UUID strings and rejects invalid values', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(parseCommunityId(`  ${id}  `)).toBe(id);
    expect(parseCommunityId('not-a-uuid')).toBeNull();
    expect(parseCommunityId('')).toBeNull();
    expect(parseCommunityId(null)).toBeNull();
  });
});

describe('formatCommunityValidationError', () => {
  it('returns specific messages for invalid name and description', () => {
    const tooShort = communityCreateSchema.safeParse({ name: 'ab' });
    expect(tooShort.success).toBe(false);
    if (!tooShort.success) {
      expect(formatCommunityValidationError(tooShort.error)).toBe(
        'Community name must be at least 3 characters.',
      );
    }

    const tooLong = communityCreateSchema.safeParse({ name: 'a'.repeat(81) });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(formatCommunityValidationError(tooLong.error)).toBe(
        'Community name must be 80 characters or fewer.',
      );
    }

    const descTooLong = communityCreateSchema.safeParse({
      name: 'Valid Club',
      description: 'x'.repeat(501),
    });
    expect(descTooLong.success).toBe(false);
    if (!descTooLong.success) {
      expect(formatCommunityValidationError(descTooLong.error)).toBe(
        'Community description must be 500 characters or fewer.',
      );
    }
  });
});

describe('existingMembershipMessage', () => {
  it('describes each membership status clearly', () => {
    expect(existingMembershipMessage('active')).toBe('You are already a member of this community.');
    expect(existingMembershipMessage('pending')).toBe(
      'Your join request is already pending moderator approval.',
    );
    expect(existingMembershipMessage('rejected')).toBe('Your previous join request was declined.');
  });
});

describe('mapSphereDbError', () => {
  it('maps duplicate, permission, foreign key, and unknown errors', () => {
    expect(mapSphereDbError('community', { code: '23505' })).toEqual({
      ok: false,
      title: 'Could not create community',
      description: 'A community with this name already exists.',
    });
    expect(mapSphereDbError('post', { code: '42501' })).toEqual({
      ok: false,
      title: 'Could not publish post',
      description: 'Join this community before posting.',
    });
    expect(mapSphereDbError('community', { code: '42501' })).toEqual({
      ok: false,
      title: 'Could not create community',
      description: 'You do not have permission to create communities.',
    });
    expect(
      mapSphereDbError('community', {
        code: '42501',
        message: 'new row violates row-level security policy for table "sphere_communities"',
      }),
    ).toEqual({
      ok: false,
      title: 'Could not create community',
      description: 'You do not have permission to create communities.',
    });
    expect(
      mapSphereDbError('community', {
        code: '42501',
        message: 'permission denied for table sphere_communities',
      }),
    ).toEqual({
      ok: false,
      title: 'Could not create community',
      description:
        'Database access is not configured for this action. Please contact an administrator.',
    });
    expect(mapSphereDbError('join', { code: '23503' })).toEqual({
      ok: false,
      title: 'Could not join community',
      description: 'That community could not be found.',
    });
    expect(mapSphereDbError('join', { code: '22P02' })).toEqual({
      ok: false,
      title: 'Could not join community',
      description: 'Invalid community identifier.',
    });
    expect(mapSphereDbError('post', { code: '99999' })).toEqual({
      ok: false,
      title: 'Could not publish post',
      description: 'Please try again in a moment.',
    });
    expect(mapSphereDbError('leave', { code: '42501' })).toEqual({
      ok: false,
      title: 'Could not submit leave request',
      description: 'You do not have permission to leave this community.',
    });
    expect(
      mapSphereDbError('leave', {
        code: '42501',
        message: 'permission denied for table sphere_memberships',
      }),
    ).toEqual({
      ok: false,
      title: 'Could not submit leave request',
      description:
        'Database access is not configured for this action. Please contact an administrator.',
    });
    expect(mapSphereDbError('report', { code: '42501' })).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'You do not have permission to report this post.',
    });
    expect(
      mapSphereDbError('report', {
        code: '42501',
        message: 'permission denied for table sphere_reports',
      }),
    ).toEqual({
      ok: false,
      title: 'Could not send report',
      description:
        'Database access is not configured for this action. Please contact an administrator.',
    });
    expect(mapSphereDbError('report', { code: '23503' })).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'That post could not be found.',
    });
    expect(mapSphereDbError('report', { code: '22P02' })).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'Invalid post identifier.',
    });
  });
});
