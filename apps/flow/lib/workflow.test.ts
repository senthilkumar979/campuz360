import { describe, expect, it } from 'vitest';
import { buildPipelineSteps, leaveDayCount, statusLabel } from './workflow';

describe('workflow pipeline', () => {
  it('marks pending request at advisor step', () => {
    const steps = buildPipelineSteps({ status: 'pending', current_stage: 'advisor' }, [{ action: 'submit', stage: 'advisor' }]);
    expect(steps.find((s) => s.id === 'advisor')?.state).toBe('current');
    expect(steps.find((s) => s.id === 'closed')?.state).toBe('upcoming');
  });

  it('marks registrar step current after advisor approval', () => {
    const steps = buildPipelineSteps(
      { status: 'advisor_approved', current_stage: 'registrar' },
      [
        { action: 'submit', stage: 'advisor' },
        { action: 'approve', stage: 'advisor' },
      ],
    );
    expect(steps.find((s) => s.id === 'registrar')?.state).toBe('current');
  });

  it('skips registrar after advisor rejection', () => {
    const steps = buildPipelineSteps(
      { status: 'rejected', current_stage: 'done' },
      [
        { action: 'submit', stage: 'advisor' },
        { action: 'reject', stage: 'advisor' },
      ],
    );
    expect(steps.find((s) => s.id === 'advisor')?.state).toBe('rejected');
    expect(steps.find((s) => s.id === 'registrar')?.state).toBe('skipped');
  });
});

describe('workflow helpers', () => {
  it('labels statuses for display', () => {
    expect(statusLabel('advisor_approved')).toBe('Pending registrar');
  });

  it('counts inclusive leave days', () => {
    expect(leaveDayCount('2026-01-12', '2026-01-14')).toBe(3);
  });
});