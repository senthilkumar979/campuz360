import { describe, expect, it } from 'vitest';
import { canApproveFlow } from './decide';
import { flowNav } from './nav';

describe('flowNav', () => {
  it('omits My tasks when user cannot approve', () => {
    expect(flowNav(false)).toEqual([{ href: '/flow', label: 'My requests' }]);
  });

  it('includes My tasks when user can approve', () => {
    expect(flowNav(true)).toEqual([
      { href: '/flow', label: 'My requests' },
      { href: '/flow/tasks', label: 'My tasks' },
    ]);
  });

  it('hides My tasks for users without flow.leave.approve or flow.admin', () => {
    const permissions = ['nexus.access', 'flow.access', 'flow.leave.submit'] as const;
    expect(flowNav(canApproveFlow(permissions))).toEqual([
      { href: '/flow', label: 'My requests' },
    ]);
  });

  it.each([
    [['flow.access', 'flow.leave.approve']],
    [['flow.access', 'flow.admin']],
    [['flow.leave.approve', 'flow.admin']],
  ] as const)('shows My tasks for permissions %j', (permissions) => {
    expect(flowNav(canApproveFlow(permissions))).toEqual([
      { href: '/flow', label: 'My requests' },
      { href: '/flow/tasks', label: 'My tasks' },
    ]);
  });
});
