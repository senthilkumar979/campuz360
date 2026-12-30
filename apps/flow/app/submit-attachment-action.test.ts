import { beforeEach, describe, expect, it } from 'vitest';
import {
  expectRedirect,
  formData,
  getMocks,
  makeSubmitDatabase,
  nextCalendarDate,
  resetActionMocks,
} from './actions-test-utils';
import { submitLeaveAction } from './actions';

const mocks = getMocks();

describe('submitLeaveAction attachment handling', () => {
  beforeEach(resetActionMocks);

  it('uploads the optional PDF before inserting its path on the request', async () => {
    const { requestBuilder, storageUpload } = makeSubmitDatabase();
    const submission = formData({
      dateFrom: nextCalendarDate(1),
      dateTo: nextCalendarDate(2),
      reason: 'Family commitment',
    });
    submission.set('attachment', new File(['%PDF-1.7'], 'evidence.pdf', {
      type: 'application/pdf',
    }));

    await expectRedirect(submitLeaveAction(submission), '/?leaveSuccess=1');

    const inserted = requestBuilder.insert.mock.calls[0]?.[0];
    expect(storageUpload).toHaveBeenCalledWith(
      inserted.attachment_path,
      new Uint8Array(new TextEncoder().encode('%PDF-1.7')),
      { contentType: 'application/pdf', upsert: false },
    );
    expect(inserted.attachment_path).toMatch(
      /^student-1\/[0-9a-f-]{36}\/evidence\.pdf$/i,
    );
    expect(inserted.id).toBe(inserted.attachment_path.split('/')[1]);
  });

  it('blocks an unauthorized submitter before attempting file storage', async () => {
    const { storageUpload } = makeSubmitDatabase();
    mocks.userHasPermission.mockResolvedValue(false);
    const submission = formData({
      dateFrom: nextCalendarDate(1),
      dateTo: nextCalendarDate(2),
      reason: 'Family commitment',
    });
    submission.set('attachment', new File(['%PDF-1.7'], 'evidence.pdf', {
      type: 'application/pdf',
    }));

    await expectRedirect(submitLeaveAction(submission), '/?leaveError=permission');
    expect(storageUpload).not.toHaveBeenCalled();
  });

  it('cleans up an uploaded file when the request insert fails', async () => {
    const { storageRemove } = makeSubmitDatabase({
      data: null,
      error: { code: '42501', message: 'row-level security violation' },
    });
    const submission = formData({
      dateFrom: nextCalendarDate(1),
      dateTo: nextCalendarDate(2),
      reason: 'Family commitment',
    });
    submission.set('attachment', new File(['%PDF-1.7'], 'evidence.pdf', {
      type: 'application/pdf',
    }));

    await expectRedirect(submitLeaveAction(submission), '/?leaveError=submit');
    expect(storageRemove).toHaveBeenCalledWith([
      expect.stringMatching(/^student-1\/[0-9a-f-]{36}\/evidence\.pdf$/i),
    ]);
  });
});
