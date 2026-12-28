import { describe, expect, it } from 'vitest';
import {
  inboxListParams,
  notificationCategory,
  notificationCategoryLabel,
  notificationHref,
  parseNotificationCategory,
  parseNotificationStatus,
} from './notifications';

describe('notification inbox helpers', () => {
  it('parses known status and category filters', () => {
    expect(parseNotificationStatus('unread')).toBe('unread');
    expect(parseNotificationStatus(['read', 'all'])).toBe('read');
    expect(parseNotificationStatus('pending')).toBe('all');
    expect(parseNotificationCategory('events')).toBe('events');
    expect(parseNotificationCategory('unknown')).toBe('all');
  });

  it('labels known categories and falls back to campus', () => {
    expect(notificationCategory('workflow')).toBe('workflow');
    expect(notificationCategory('other')).toBe('system');
    expect(notificationCategoryLabel('announcements')).toBe('Announcement');
    expect(notificationCategoryLabel(null)).toBe('Campus');
  });

  it('accepts only same-origin campus paths as notification links', () => {
    expect(notificationHref('/flow')).toBe('/flow');
    expect(notificationHref('/pulse/events/1')).toBe('/pulse/events/1');
    expect(notificationHref('https://example.com')).toBeNull();
    expect(notificationHref('//evil.example')).toBeNull();
    expect(notificationHref(null)).toBeNull();
  });

  it('omits default inbox filters from list params', () => {
    expect(inboxListParams({ pageSize: 10, status: 'all', category: 'all' })).toEqual({
      pageSize: 10,
      status: undefined,
      category: undefined,
    });
    expect(inboxListParams({ pageSize: 20, status: 'unread', category: 'workflow', view: 'cards' })).toEqual({
      pageSize: 20,
      view: 'cards',
      status: 'unread',
      category: 'workflow',
    });
    expect(inboxListParams({ pageSize: 10, status: 'all', category: 'all', view: 'table' }).view).toBeUndefined();
  });
});
