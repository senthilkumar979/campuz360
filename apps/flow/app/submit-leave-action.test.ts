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

const mocks = getMocks();

describe('submitLeaveAction', () => {
  beforeEach(resetActionMocks);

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
    const { requestBuilder, eventInsert } = makeSubmitDatabase();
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
    expect(requestBuilder.insert).toHaveBeenCalledWith({
      requester_id: 'student-1',
      type: 'medical',
      date_from: dateFrom,
      date_to: dateTo,
      reason: 'Family commitment',
      status: 'pending',
      current_stage: 'advisor',
    });
    expect(eventInsert).toHaveBeenCalledWith({
      request_id: 'request-1',
      actor_id: 'student-1',
      action: 'submit',
      stage: 'advisor',
    });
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
