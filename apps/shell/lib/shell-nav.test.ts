import { describe, expect, it } from 'vitest';
import { accountInitials, isShellNavActive, notificationBellLabel } from './shell-nav';

describe('isShellNavActive', () => {
  it('matches Dashboard only on the home route', () => {
    expect(isShellNavActive('/', '/')).toBe(true);
    expect(isShellNavActive('/search', '/')).toBe(false);
    expect(isShellNavActive('/handbook', '/')).toBe(false);
  });

  it('matches Handbook on the index and nested docs', () => {
    expect(isShellNavActive('/handbook', '/handbook')).toBe(true);
    expect(isShellNavActive('/handbook/architecture', '/handbook')).toBe(true);
    expect(isShellNavActive('/', '/handbook')).toBe(false);
  });
});

describe('notificationBellLabel', () => {
  it('includes the unread count when there are unread items', () => {
    expect(notificationBellLabel(0)).toBe('Notifications');
    expect(notificationBellLabel(1)).toBe('Notifications, 1 unread');
    expect(notificationBellLabel(2)).toBe('Notifications, 2 unread');
  });
});

describe('accountInitials', () => {
  it('uses the first two characters of a simple local part', () => {
    expect(accountInitials('demo01@campuz360.test')).toBe('DE');
  });

  it('uses the first letter of dotted name parts', () => {
    expect(accountInitials('ada.lovelace@campuz360.test')).toBe('AL');
  });
});
