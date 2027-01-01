import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  PREFERENCE_FIELDS,
  parsePreferencesForm,
  resolvePreferences,
} from './preferences';

describe('notification preference helpers', () => {
  it('defines all six preference fields with true defaults', () => {
    expect(PREFERENCE_FIELDS.map((field) => field.key)).toEqual([
      'email_workflow',
      'email_announcements',
      'email_events',
      'inapp_workflow',
      'inapp_announcements',
      'inapp_events',
    ]);
    expect(DEFAULT_PREFERENCES).toEqual({
      email_workflow: true,
      email_announcements: true,
      email_events: true,
      inapp_workflow: true,
      inapp_announcements: true,
      inapp_events: true,
    });
  });

  it('defaults every toggle to true when no saved row exists', () => {
    expect(resolvePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(resolvePreferences(undefined)).toEqual(DEFAULT_PREFERENCES);
  });

  it('preserves explicit false values and defaults missing columns to true', () => {
    expect(
      resolvePreferences({
        inapp_announcements: false,
        email_events: false,
        inapp_workflow: null,
      }),
    ).toEqual({
      email_workflow: true,
      email_announcements: true,
      email_events: false,
      inapp_workflow: true,
      inapp_announcements: false,
      inapp_events: true,
    });
  });

  it('parses form checkbox values strictly from "on"', () => {
    const formData = new FormData();
    formData.set('email_workflow', 'on');
    formData.set('inapp_workflow', 'on');
    formData.set('inapp_events', 'true');

    expect(parsePreferencesForm(formData)).toEqual({
      email_workflow: true,
      email_announcements: false,
      email_events: false,
      inapp_workflow: true,
      inapp_announcements: false,
      inapp_events: false,
    });
  });
});
