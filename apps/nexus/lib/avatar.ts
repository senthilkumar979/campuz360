export const AVATAR_BUCKET = 'avatars';
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const AVATAR_SIGNED_URL_TTL_SECONDS = 3600;

export const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedAvatarMime = (typeof ALLOWED_AVATAR_TYPES)[number];

export const AVATAR_ERROR_MESSAGES = {
  missing_file: 'Please choose a JPEG, PNG, or WebP image to upload.',
  empty_file: 'The selected file is empty. Please choose a valid image.',
  file_too_large: 'Image must be 5 MB or smaller.',
  invalid_type: 'Only JPEG, PNG, and WebP images are supported.',
  spoofed_file: 'The file contents do not match its image type.',
  invalid_webp: 'Converted avatar must be a valid WebP image (5 MB or smaller).',
  conversion_failed: 'Could not convert this image to WebP in your browser. Try a WebP image or a different browser.',
  upload_failed: 'Avatar upload failed. Your existing avatar was not changed.',
  profile_update_failed: 'Could not save your profile avatar. Please try again.',
} as const;

export type AvatarErrorCode = keyof typeof AVATAR_ERROR_MESSAGES;

export function isAvatarErrorCode(value: string | undefined): value is AvatarErrorCode {
  return Boolean(value && Object.hasOwn(AVATAR_ERROR_MESSAGES, value));
}

export function getAvatarErrorMessage(code: string | undefined): string | null {
  if (!isAvatarErrorCode(code)) return null;
  return AVATAR_ERROR_MESSAGES[code];
}

export function getAvatarPath(userId: string): string {
  return `${userId}/avatar.webp`;
}

export function getInitials(displayName: string | null | undefined, email: string | null | undefined): string {
  const source = (displayName ?? '').trim() || (email ?? '').split('@')[0]?.trim() || '';
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function detectImageMimeType(bytes: Uint8Array): AllowedAvatarMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateAvatarMetadata(mimeType: string, size: number): AvatarErrorCode | null {
  if (size <= 0) return 'empty_file';
  if (size > MAX_AVATAR_BYTES) return 'file_too_large';
  if (!(ALLOWED_AVATAR_TYPES as readonly string[]).includes(mimeType)) return 'invalid_type';
  return null;
}

export type AvatarValidationResult =
  | { ok: true; mimeType: AllowedAvatarMime }
  | { ok: false; error: AvatarErrorCode };

export function validateAvatarBytes(mimeType: string, size: number, bytes: Uint8Array): AvatarValidationResult {
  const metadataError = validateAvatarMetadata(mimeType, size);
  if (metadataError) return { ok: false, error: metadataError };

  const detected = detectImageMimeType(bytes);
  if (!detected || detected !== mimeType) {
    return { ok: false, error: 'spoofed_file' };
  }

  return { ok: true, mimeType: detected };
}

export function validateWebpBytes(mimeType: string, size: number, bytes: Uint8Array): AvatarValidationResult {
  if (size <= 0) return { ok: false, error: 'empty_file' };
  if (size > MAX_AVATAR_BYTES) return { ok: false, error: 'file_too_large' };
  if (mimeType !== 'image/webp') return { ok: false, error: 'invalid_webp' };

  const detected = detectImageMimeType(bytes);
  if (detected !== 'image/webp') {
    return { ok: false, error: 'invalid_webp' };
  }

  return { ok: true, mimeType: 'image/webp' };
}
