import { describe, expect, it } from 'vitest';
import {
  flowAttachmentPath,
  MAX_FLOW_ATTACHMENT_BYTES,
  validateFlowAttachment,
} from './attachment';

describe('Flow attachment validation', () => {
  it('accepts a PDF with the matching signature', async () => {
    const file = new File(['%PDF-1.7'], 'evidence.pdf', { type: 'application/pdf' });
    const result = await validateFlowAttachment(file);
    expect(result.ok).toBe(true);
  });

  it('accepts a file exactly at the configured size limit', async () => {
    const bytes = new Uint8Array(MAX_FLOW_ATTACHMENT_BYTES);
    bytes.set(new TextEncoder().encode('%PDF-1.7'));
    const file = new File([bytes], 'evidence.pdf', { type: 'application/pdf' });
    await expect(validateFlowAttachment(file)).resolves.toMatchObject({ ok: true });
  });

  it('rejects unsupported, oversized, and mismatched files', async () => {
    const unsupported = new File(['content'], 'notes.txt', { type: 'text/plain' });
    const oversized = new File(
      [new Uint8Array(MAX_FLOW_ATTACHMENT_BYTES + 1)],
      'large.pdf',
      { type: 'application/pdf' },
    );
    const spoofed = new File(['not a PDF'], 'fake.pdf', { type: 'application/pdf' });

    await expect(validateFlowAttachment(unsupported)).resolves.toEqual({
      ok: false,
      error: 'invalid_type',
    });
    await expect(validateFlowAttachment(oversized)).resolves.toEqual({
      ok: false,
      error: 'too_large',
    });
    await expect(validateFlowAttachment(spoofed)).resolves.toEqual({
      ok: false,
      error: 'spoofed',
    });
  });

  it('builds a path with sanitized filename and the validated type extension', () => {
    expect(flowAttachmentPath('user-1', 'request-1', '../medical note.pdf', 'application/pdf'))
      .toBe('user-1/request-1/medical_note.pdf');
  });
});
