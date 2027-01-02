import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectRedirect,
  formData,
  getMocks,
  makeSubmitDatabase,
  nextCalendarDate,
  resetActionMocks,
} from './actions-test-utils';
import { submitLeaveAction } from './actions';
import { MAX_FLOW_ATTACHMENT_BYTES, validateFlowAttachment } from '../lib/attachment';

const mocks = getMocks();

describe('submitLeaveAction', () => {
  beforeEach(resetActionMocks);

  it('accepts a supported file exactly at the server-side size limit', async () => {
    const bytes = new Uint8Array(MAX_FLOW_ATTACHMENT_BYTES);
    bytes.set(new TextEncoder().encode('%PDF-1.7'));
    await expect(
      validateFlowAttachment(new File([bytes], 'evidence.pdf', { type: 'application/pdf' })),
    ).resolves.toMatchObject({ ok: true });
  });

  it('rejects invalid submissions before authentication or database writes', async () => {
    await expectRedirect(
      submitLeaveAction(formData({
        dateFrom: '2000-01-01',
        dateTo: '2000-01-02',
        reason: 'Too short',
      })),
      '/?leaveError=invalid_leave_request',
    );
    expect(mocks.getFlowActiveUser).not.toHaveBeenCalled();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it.each(['unlisted', ''])('rejects invalid leave type %s before authentication', async (leaveType) => {
    await expectRedirect(
      submitLeaveAction(formData({
        leaveType,
        dateFrom: nextCalendarDate(1),
        dateTo: nextCalendarDate(2),
        reason: 'Family commitment',
      })),
      '/?leaveError=invalid_leave_type',
    );
    expect(mocks.getFlowActiveUser).not.toHaveBeenCalled();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('rejects submissions without the submit permission', async () => {
    mocks.userHasPermission.mockResolvedValue(false);
    await expectRedirect(
      submitLeaveAction(formData({
        dateFrom: nextCalendarDate(1),
        dateTo: nextCalendarDate(2),
        reason: 'Family commitment',
      })),
      '/?leaveError=permission',
    );
    expect(mocks.userHasPermission).toHaveBeenCalledWith('student-1', 'flow.leave.submit');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('inserts a valid pending request and its submit event', async () => {
    const { requestBuilder, eventInsert, rpc } = makeSubmitDatabase(undefined, undefined, [
      'approver-1',
      'student-1',
    ]);
    const dateFrom = nextCalendarDate(1);
    const dateTo = nextCalendarDate(2);
    await expectRedirect(
      submitLeaveAction(formData({
        leaveType: 'medical',
        dateFrom,
        dateTo,
        reason: 'Family commitment',
      })),
      '/?leaveSuccess=1',
    );
    expect(requestBuilder.insert).toHaveBeenCalledWith(expect.objectContaining({
      requester_id: 'student-1',
      type: 'medical',
      date_from: dateFrom,
      date_to: dateTo,
      reason: 'Family commitment',
      status: 'pending',
      current_stage: 'advisor',
      attachment_path: null,
    }));
    expect(requestBuilder.insert.mock.calls[0]?.[0].id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(eventInsert).toHaveBeenCalledWith({
      request_id: 'request-1',
      actor_id: 'student-1',
      action: 'submit',
      stage: 'advisor',
    });
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledWith('create_notification', expect.objectContaining({
      p_user_id: 'student-1',
      p_link: '/flow/requests/request-1',
      p_category: 'workflow',
    }));
    expect(rpc).toHaveBeenCalledWith('create_notification', expect.objectContaining({
      p_user_id: 'approver-1',
      p_link: '/flow/tasks',
      p_category: 'workflow',
    }));
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/flow');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/flow/tasks');
  });

  it('uses the save feedback code only when the request insert fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { eventInsert } = makeSubmitDatabase({
      data: null,
      error: { code: '42501', message: 'row-level security violation' },
    });
    await expectRedirect(
      submitLeaveAction(formData({
        dateFrom: nextCalendarDate(1),
        dateTo: nextCalendarDate(2),
        reason: 'Family commitment',
      })),
      '/?leaveError=submit',
    );
    expect(eventInsert).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith('[flow:submit] flow_requests insert failed', {
      code: '42501',
      message: 'row-level security violation',
    });
    errorSpy.mockRestore();
  });

  it('distinguishes an event insert failure after saving the pending request', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { requestBuilder, eventInsert } = makeSubmitDatabase(undefined, {
      error: { code: '42501', message: 'row-level security violation' },
    });
    await expectRedirect(
      submitLeaveAction(formData({
        dateFrom: nextCalendarDate(1),
        dateTo: nextCalendarDate(2),
        reason: 'Family commitment',
      })),
      '/?leaveError=event_write',
    );
    expect(requestBuilder.insert).toHaveBeenCalled();
    expect(eventInsert).toHaveBeenCalledWith({
      request_id: 'request-1',
      actor_id: 'student-1',
      action: 'submit',
      stage: 'advisor',
    });
    expect(errorSpy).toHaveBeenCalledWith('[flow:submit] flow_approval_events insert failed', {
      code: '42501',
      message: 'row-level security violation',
    });
    errorSpy.mockRestore();
  });
});
