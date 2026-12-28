import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_AVATAR_BYTES,
  getAvatarErrorMessage,
  getAvatarPath,
  getInitials,
  validateAvatarBytes,
  validateWebpBytes,
} from './avatar';

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const TEXT_BYTES = new TextEncoder().encode('not-an-image');

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const revalidatePathMock = vi.fn();
const getUserMock = vi.fn();
const isUserActiveMock = vi.fn();
const uploadMock = vi.fn();
const maybeSingleMock = vi.fn();
const selectMock = vi.fn(() => ({ maybeSingle: maybeSingleMock }));
const updateEqMock = vi.fn(() => ({ select: selectMock }));
const updateMock = vi.fn(() => ({ eq: updateEqMock }));

vi.mock('next/navigation', () => ({ redirect: (url: string) => redirectMock(url) }));
vi.mock('next/cache', () => ({ revalidatePath: (path: string) => revalidatePathMock(path) }));
vi.mock('@campuz360/auth/server', () => ({
  getUser: () => getUserMock(),
  isUserActive: (userId: string) => isUserActiveMock(userId),
  getActiveUser: async () => {
    const user = await getUserMock();
    if (!user) return null;
    return (await isUserActiveMock(user.id)) ? user : null;
  },
  getUserPermissions: vi.fn().mockResolvedValue([]),
  userHasPermission: vi.fn().mockResolvedValue(false),
  createClient: async () => ({
    storage: { from: () => ({ upload: uploadMock }) },
    from: () => ({ update: updateMock }),
  }),
}));

describe('avatar helpers', () => {
  it('accepts valid JPEG, PNG, and WebP signatures', () => {
    expect(validateAvatarBytes('image/jpeg', JPEG_BYTES.length, JPEG_BYTES)).toEqual({
      ok: true,
      mimeType: 'image/jpeg',
    });
    expect(validateAvatarBytes('image/png', PNG_BYTES.length, PNG_BYTES)).toEqual({
      ok: true,
      mimeType: 'image/png',
    });
    expect(validateAvatarBytes('image/webp', WEBP_BYTES.length, WEBP_BYTES)).toEqual({
      ok: true,
      mimeType: 'image/webp',
    });
  });

  it('rejects unsupported MIME types, empty files, oversized files, and spoofed bytes', () => {
    expect(validateAvatarBytes('image/gif', PNG_BYTES.length, PNG_BYTES)).toEqual({
      ok: false,
      error: 'invalid_type',
    });
    expect(validateAvatarBytes('image/png', 0, new Uint8Array())).toEqual({
      ok: false,
      error: 'empty_file',
    });
    expect(validateAvatarBytes('image/png', MAX_AVATAR_BYTES + 1, PNG_BYTES)).toEqual({
      ok: false,
      error: 'file_too_large',
    });
    expect(validateAvatarBytes('image/jpeg', TEXT_BYTES.length, TEXT_BYTES)).toEqual({
      ok: false,
      error: 'spoofed_file',
    });
    expect(validateAvatarBytes('image/jpeg', PNG_BYTES.length, PNG_BYTES)).toEqual({
      ok: false,
      error: 'spoofed_file',
    });
  });

  it('enforces real WebP bytes for the converted avatar payload', () => {
    expect(validateWebpBytes('image/webp', WEBP_BYTES.length, WEBP_BYTES)).toEqual({
      ok: true,
      mimeType: 'image/webp',
    });
    expect(validateWebpBytes('image/jpeg', JPEG_BYTES.length, JPEG_BYTES)).toEqual({
      ok: false,
      error: 'invalid_webp',
    });
    expect(validateWebpBytes('image/webp', PNG_BYTES.length, PNG_BYTES)).toEqual({
      ok: false,
      error: 'invalid_webp',
    });
    expect(validateWebpBytes('image/webp', MAX_AVATAR_BYTES + 1, WEBP_BYTES)).toEqual({
      ok: false,
      error: 'file_too_large',
    });
  });

  it('builds the exact user-scoped avatar.webp path, initials, and safe error messages', () => {
    expect(getAvatarPath('user-123')).toBe('user-123/avatar.webp');
    expect(getInitials('Ada Lovelace', 'ada@campus.edu')).toBe('AL');
    expect(getInitials('', 'ada@campus.edu')).toBe('AD');
    expect(getInitials('', '')).toBe('?');
    expect(getAvatarErrorMessage('file_too_large')).toBe('Image must be 5 MB or smaller.');
    expect(getAvatarErrorMessage('__proto__')).toBeNull();
    expect(getAvatarErrorMessage('raw postgres error')).toBeNull();
  });
});

describe('uploadAvatarAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ id: 'user-123' });
    isUserActiveMock.mockResolvedValue(true);
    uploadMock.mockResolvedValue({ error: null });
    maybeSingleMock.mockResolvedValue({ data: { id: 'user-123' }, error: null });
  });

  it('redirects signed-out users to /login before uploading', async () => {
    getUserMock.mockResolvedValue(null);
    const { uploadAvatarAction } = await import('../app/profile/actions');
    const formData = new FormData();
    formData.set('avatar', new File([WEBP_BYTES], 'avatar.webp', { type: 'image/webp' }));

    await expect(uploadAvatarAction(formData)).rejects.toThrow('NEXT_REDIRECT:/login');
    expect(uploadMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('uploads to {userId}/avatar.webp with upsert and updates profile on success', async () => {
    const { uploadAvatarAction } = await import('../app/profile/actions');
    const formData = new FormData();
    formData.set('originalFile', new File([PNG_BYTES], 'photo.png', { type: 'image/png' }));
    formData.set('avatar', new File([WEBP_BYTES], 'avatar.webp', { type: 'image/webp' }));

    await expect(uploadAvatarAction(formData)).rejects.toThrow('NEXT_REDIRECT:/profile?avatar=updated');
    expect(uploadMock).toHaveBeenCalledWith(
      'user-123/avatar.webp',
      expect.any(Uint8Array),
      { contentType: 'image/webp', upsert: true },
    );
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ avatar_path: 'user-123/avatar.webp' }),
    );
    expect(updateEqMock).toHaveBeenCalledWith('id', 'user-123');
    expect(revalidatePathMock).toHaveBeenCalledWith('/profile');
  });

  it('does not update profile when storage upload fails', async () => {
    uploadMock.mockResolvedValue({ error: { message: 'boom' } });
    const { uploadAvatarAction } = await import('../app/profile/actions');
    const formData = new FormData();
    formData.set('avatar', new File([WEBP_BYTES], 'avatar.webp', { type: 'image/webp' }));

    await expect(uploadAvatarAction(formData)).rejects.toThrow(
      'NEXT_REDIRECT:/profile?avatarError=upload_failed',
    );
    expect(updateMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('reports profile_update_failed when no profile row is updated', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    maybeSingleMock.mockResolvedValue({ data: null, error: null });
    const { uploadAvatarAction } = await import('../app/profile/actions');
    const formData = new FormData();
    formData.set('avatar', new File([WEBP_BYTES], 'avatar.webp', { type: 'image/webp' }));

    await expect(uploadAvatarAction(formData)).rejects.toThrow(
      'NEXT_REDIRECT:/profile?avatarError=profile_update_failed',
    );
    expect(consoleSpy).toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('rejects spoofed original files and non-File originalFile entries before uploading', async () => {
    const { uploadAvatarAction } = await import('../app/profile/actions');
    const spoofed = new FormData();
    spoofed.set('originalFile', new File([TEXT_BYTES], 'fake.jpg', { type: 'image/jpeg' }));
    spoofed.set('avatar', new File([WEBP_BYTES], 'avatar.webp', { type: 'image/webp' }));
    await expect(uploadAvatarAction(spoofed)).rejects.toThrow(
      'NEXT_REDIRECT:/profile?avatarError=spoofed_file',
    );

    const nonFile = new FormData();
    nonFile.set('originalFile', 'not-a-file');
    nonFile.set('avatar', new File([WEBP_BYTES], 'avatar.webp', { type: 'image/webp' }));
    await expect(uploadAvatarAction(nonFile)).rejects.toThrow(
      'NEXT_REDIRECT:/profile?avatarError=invalid_type',
    );

    expect(uploadMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });
});
