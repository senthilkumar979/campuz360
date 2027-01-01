export const PREFERENCE_FIELDS = [
  { key: 'email_workflow', label: 'Email · Workflow' },
  { key: 'email_announcements', label: 'Email · Announcements' },
  { key: 'email_events', label: 'Email · Events' },
  { key: 'inapp_workflow', label: 'In-app · Workflow' },
  { key: 'inapp_announcements', label: 'In-app · Announcements' },
  { key: 'inapp_events', label: 'In-app · Events' },
] as const;

export type PreferenceKey = (typeof PREFERENCE_FIELDS)[number]['key'];

export type NotificationPreferences = Record<PreferenceKey, boolean>;

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  email_workflow: true,
  email_announcements: true,
  email_events: true,
  inapp_workflow: true,
  inapp_announcements: true,
  inapp_events: true,
};

export function resolvePreferences(
  row: Partial<Record<PreferenceKey, boolean | null | undefined>> | null | undefined,
): NotificationPreferences {
  return {
    email_workflow: row?.email_workflow ?? DEFAULT_PREFERENCES.email_workflow,
    email_announcements: row?.email_announcements ?? DEFAULT_PREFERENCES.email_announcements,
    email_events: row?.email_events ?? DEFAULT_PREFERENCES.email_events,
    inapp_workflow: row?.inapp_workflow ?? DEFAULT_PREFERENCES.inapp_workflow,
    inapp_announcements: row?.inapp_announcements ?? DEFAULT_PREFERENCES.inapp_announcements,
    inapp_events: row?.inapp_events ?? DEFAULT_PREFERENCES.inapp_events,
  };
}

export function parsePreferencesForm(formData: FormData): NotificationPreferences {
  return {
    email_workflow: formData.get('email_workflow') === 'on',
    email_announcements: formData.get('email_announcements') === 'on',
    email_events: formData.get('email_events') === 'on',
    inapp_workflow: formData.get('inapp_workflow') === 'on',
    inapp_announcements: formData.get('inapp_announcements') === 'on',
    inapp_events: formData.get('inapp_events') === 'on',
  };
}
