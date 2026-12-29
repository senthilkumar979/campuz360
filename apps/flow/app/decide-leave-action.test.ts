import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectRedirect,
  formData,
  getMocks,
  makeDecisionDatabase,
  resetActionMocks,
} from './actions-test-utils';
import { decideLeaveAction } from './actions';

const mocks = getMocks();

describe('decideLeaveAction', () => {
  beforeEach(resetActionMocks);

  it.each([
    {
      decision: 'approve',
      status: 'pending',
      currentStage: 'advisor',
      expectedStatus: 'advisor_approved',
      expectedStage: 'registrar',
    },
    {
      decision: 'reject',
      status: 'advisor_approved',
      currentStage: 'registrar',
      expectedStatus: 'rejected',
      expectedStage: 'done',
    },
  ])('writes a $decision event for the captured $currentStage stage', async ({
    decision,
    status,
    currentStage,
    expectedStatus,
    expectedStage,
  }) => {
    const { requestBuilder, eventInsert } = makeDecisionDatabase({
      id: 'request-1',
      requester_id: 'student-1',
      status,
      current_stage: currentStage,
    });
    await decideLeaveAction(formData({
      requestId: 'request-1',
      decision,
      comment: 'Reviewed',
    }));
    expect(requestBuilder.update).toHaveBeenCalledWith({
      status: expectedStatus,
      current_stage: expectedStage,
    });
    expect(requestBuilder.eq).toHaveBeenCalledWith('current_stage', currentStage);
    expect(requestBuilder.eq).toHaveBeenCalledWith('status', status);
    expect(eventInsert).toHaveBeenCalledWith({
      request_id: 'request-1',
      actor_id: 'student-1',
      action: decision,
      stage: currentStage,
      comment: 'Reviewed',
    });
  });

  it('logs decision write errors and redirects with an allowlisted code', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    makeDecisionDatabase(
      {
        id: 'request-1',
        requester_id: 'student-1',
        status: 'pending',
        current_stage: 'advisor',
      },
      {
        data: null,
        error: { code: '42501', message: 'update denied by row-level security' },
      },
    );
    await expectRedirect(
      decideLeaveAction(formData({
        requestId: 'request-1',
        decision: 'approve',
        comment: '',
      })),
      '/tasks?decisionError=decision',
    );
    expect(errorSpy).toHaveBeenCalledWith('[flow:decision] flow_requests update failed', {
      code: '42501',
      message: 'update denied by row-level security',
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/flow');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/flow/tasks');
    errorSpy.mockRestore();
  });
});
