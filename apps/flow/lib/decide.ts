import type { Permission } from '@campuz360/contracts';

export type Decision = 'approve' | 'reject';

export interface RequestState {
  status: string;
  current_stage: string;
}

export interface DecisionTransition {
  nextStatus: 'advisor_approved' | 'completed' | 'rejected';
  nextStage: 'registrar' | 'done';
  eventAction: Decision;
  eventStage: 'advisor' | 'registrar';
}

export function canApproveFlow(permissions: readonly Permission[]): boolean {
  return permissions.includes('flow.leave.approve') || permissions.includes('flow.admin');
}

export function resolveDecisionTransition(
  request: RequestState,
  decision: string,
): DecisionTransition | null {
  if (decision !== 'approve' && decision !== 'reject') {
    return null;
  }

  if (request.status === 'pending' && request.current_stage === 'advisor') {
    return decision === 'reject'
      ? { nextStatus: 'rejected', nextStage: 'done', eventAction: 'reject', eventStage: 'advisor' }
      : { nextStatus: 'advisor_approved', nextStage: 'registrar', eventAction: 'approve', eventStage: 'advisor' };
  }

  if (request.status === 'advisor_approved' && request.current_stage === 'registrar') {
    return decision === 'reject'
      ? { nextStatus: 'rejected', nextStage: 'done', eventAction: 'reject', eventStage: 'registrar' }
      : { nextStatus: 'completed', nextStage: 'done', eventAction: 'approve', eventStage: 'registrar' };
  }

  return null;
}
