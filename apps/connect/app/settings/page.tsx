import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Badge,
  Button,
  CampusToastForm,
  Card,
  DialogFormFooter,
  EmptyState,
  FormModal,
  ModuleChrome,
} from '@campuz360/ui';
import { savePrefsAction } from '../actions';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { CONNECT_NAV } from '@/lib/nav';
import { PREFERENCE_FIELDS, resolvePreferences } from '@/lib/preferences';

export default async function SettingsPage() {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const supabase = await createClient();
  const [{ data: prefs, error: prefsError }, permissions, inbox] = await Promise.all([
    supabase
      .from('connect_preferences')
      .select('email_workflow, email_announcements, email_events, inapp_workflow, inapp_announcements, inapp_events')
      .eq('user_id', user.id)
      .maybeSingle(),
    getUserPermissions(user.id),
    loadCampusInboxPreview(user.id),
  ]);

  const values = resolvePreferences(prefs);
  const hasSavedPrefs = Boolean(prefs);

  return (
    <ModuleChrome
      title="Connect"
      moduleId="connect"
      color="#33c2f1"
      homeHref="/connect"
      currentPath="/connect/settings"
      nav={CONNECT_NAV}
      permissions={permissions}
      {...inbox}
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Notification preferences</h1>
        {!prefsError ? (
          <Badge tone={hasSavedPrefs ? 'success' : 'default'}>
            {hasSavedPrefs ? 'Saved' : 'Defaults'}
          </Badge>
        ) : null}
      </div>

      {prefsError ? (
        <EmptyState
          title="Could not load preferences"
          description="Please refresh the page or try again in a moment."
        />
      ) : (
        <>
          {!hasSavedPrefs ? (
            <EmptyState
              className="mb-4 px-5 py-4 text-left"
              title="Using default settings"
              description="All channels are enabled by default and have not been saved yet. Choose Edit preferences and save to store your choices."
            />
          ) : null}
          <Card className="mb-4">
            <ul className="space-y-2">
              {PREFERENCE_FIELDS.map(({ key, label }) => (
                <li key={key} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 font-semibold">{label}</span>
                  <span className="shrink-0 text-mut">{values[key] ? 'On' : 'Off'}</span>
                </li>
              ))}
            </ul>
          </Card>
          <FormModal
            label="Edit preferences"
            title="Edit preferences"
            description="Choose email and in-app channels for campus updates. Email delivery is stored for later use."
          >
            <CampusToastForm
              action={savePrefsAction}
              className="space-y-3"
              loading="Saving preferences..."
              success={{ title: 'Preferences saved', description: 'Your campus notification channels are updated.' }}
              error={{ title: 'Could not save preferences', description: 'Please try again in a moment.' }}
            >
              {PREFERENCE_FIELDS.map(({ key, label }) => (
                <label key={key} className="flex min-h-10 items-center gap-3 py-1 text-sm font-semibold">
                  <input type="checkbox" name={key} defaultChecked={values[key]} />
                  <span>{label}</span>
                </label>
              ))}
              <DialogFormFooter primary={<Button type="submit">Save preferences</Button>} />
            </CampusToastForm>
          </FormModal>
        </>
      )}
    </ModuleChrome>
  );
}
