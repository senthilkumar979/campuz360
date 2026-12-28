import { describe, expect, it } from 'vitest';
import { canApproveFlow, resolveDecisionTransition } from './decide';

describe('canApproveFlow', () => {
  it('returns false when user has no permissions', () => {
    expect(canApproveFlow([])).toBe(false);
  });

  it('returns false for requester-only and unrelated permissions', () => {
    expect(canApproveFlow(['nexus.access', 'flow.access', 'flow.leave.submit', 'connect.admin'])).toBe(false);
  });

  it('returns true for flow.leave.approve', () => {
    expect(canApproveFlow(['flow.access', 'flow.leave.approve'])).toBe(true);
  });

  it('returns true for flow.admin', () => {
    expect(canApproveFlow(['flow.admin'])).toBe(true);
  });

  it('returns true when user has both permissions', () => {
    expect(canApproveFlow(['flow.leave.approve', 'flow.admin'])).toBe(true);
  });
});

describe('resolveDecisionTransition', () => {
  it('moves pending advisor request to advisor_approved registrar on approve', () => {
    expect(resolveDecisionTransition({ status: 'pending', current_stage: 'advisor' }, 'approve')).toEqual({
      nextStatus: 'advisor_approved',
      nextStage: 'registrar',
      eventAction: 'approve',
      eventStage: 'advisor',
    });
  });

  it('moves advisor_approved registrar request to completed done on approve', () => {
    expect(resolveDecisionTransition({ status: 'advisor_approved', current_stage: 'registrar' }, 'approve')).toEqual({
      nextStatus: 'completed',
      nextStage: 'done',
      eventAction: 'approve',
      eventStage: 'registrar',
    });
  });

  it('rejects pending advisor request to rejected done at advisor stage', () => {
    expect(resolveDecisionTransition({ status: 'pending', current_stage: 'advisor' }, 'reject')).toEqual({
      nextStatus: 'rejected',
      nextStage: 'done',
      eventAction: 'reject',
      eventStage: 'advisor',
    });
  });

  it('rejects advisor_approved registrar request to rejected done at registrar stage', () => {
    expect(resolveDecisionTransition({ status: 'advisor_approved', current_stage: 'registrar' }, 'reject')).toEqual({
      nextStatus: 'rejected',
      nextStage: 'done',
      eventAction: 'reject',
      eventStage: 'registrar',
    });
  });

  it('returns null for invalid decisions', () => {
    expect(resolveDecisionTransition({ status: 'pending', current_stage: 'advisor' }, 'override')).toBeNull();
    expect(resolveDecisionTransition({ status: 'pending', current_stage: 'advisor' }, '')).toBeNull();
  });

  it('returns null for terminal or mismatched request states', () => {
    expect(resolveDecisionTransition({ status: 'completed', current_stage: 'done' }, 'approve')).toBeNull();
    expect(resolveDecisionTransition({ status: 'rejected', current_stage: 'done' }, 'reject')).toBeNull();
    expect(resolveDecisionTransition({ status: 'pending', current_stage: 'registrar' }, 'approve')).toBeNull();
    expect(resolveDecisionTransition({ status: 'advisor_approved', current_stage: 'advisor' }, 'reject')).toBeNull();
  });
});
