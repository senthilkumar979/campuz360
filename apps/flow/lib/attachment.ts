export const FLOW_ATTACHMENT_BUCKET = 'flow-attachments';
export const MAX_FLOW_ATTACHMENT_SIZE_MIB = 5;
export const MAX_FLOW_ATTACHMENT_BYTES = MAX_FLOW_ATTACHMENT_SIZE_MIB * 1024 * 1024;
export const FLOW_ATTACHMENT_ACCEPT =
  'application/pdf,image/jpeg,image/png,image/webp,image/gif';

const MIME_EXTENSIONS: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export type AttachmentError = 'empty' | 'too_large' | 'invalid_type' | 'spoofed';

export type AttachmentValidation =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; error: AttachmentError };

export type FlowAttachment = { file: File; bytes: Uint8Array };

export async function readFlowAttachment(
  entry: FormDataEntryValue | null,
): Promise<
  | { ok: true; attachment: FlowAttachment | null }
  | { ok: false; error: 'attachment_empty' | 'attachment_size' | 'attachment_type' | 'attachment_spoofed' }
> {
  if (entry === null || (entry instanceof File && !entry.name && !entry.size)) {
    return { ok: true, attachment: null };
  }
  if (!(entry instanceof File)) return { ok: false, error: 'attachment_type' };

  const validation = await validateFlowAttachment(entry);
  if (!validation.ok) {
    if (validation.error === 'too_large') return { ok: false, error: 'attachment_size' };
    if (validation.error === 'invalid_type') return { ok: false, error: 'attachment_type' };
    if (validation.error === 'empty') return { ok: false, error: 'attachment_empty' };
    return { ok: false, error: 'attachment_spoofed' };
  }
  return { ok: true, attachment: { file: entry, bytes: validation.bytes } };
}

export async function validateFlowAttachment(file: File): Promise<AttachmentValidation> {
  if (file.size === 0) return { ok: false, error: 'empty' };
  if (file.size > MAX_FLOW_ATTACHMENT_BYTES) return { ok: false, error: 'too_large' };
  if (!Object.prototype.hasOwnProperty.call(MIME_EXTENSIONS, file.type)) {
    return { ok: false, error: 'invalid_type' };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesFileSignature(file.type, bytes)) return { ok: false, error: 'spoofed' };
  return { ok: true, bytes };
}

export function flowAttachmentPath(
  userId: string,
  requestId: string,
  originalName: string,
  mimeType: string,
): string {
  const extension = MIME_EXTENSIONS[mimeType];
  if (!extension) throw new Error('Unsupported Flow attachment type');
  const sourceName = (originalName.split(/[\\/]/).pop() ?? '').replace(/\.[^.]*$/, '');
  const basename =
    sourceName
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 80) || 'attachment';
  return `${userId}/${requestId}/${basename}${extension}`;
}

function matchesFileSignature(mimeType: string, bytes: Uint8Array): boolean {
  if (mimeType === 'application/pdf') {
    return bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
  }
  if (mimeType === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    );
  }
  return (
    mimeType === 'image/gif' &&
    bytes.length >= 6 &&
    ['GIF87a', 'GIF89a'].includes(String.fromCharCode(...bytes.slice(0, 6)))
  );
}
