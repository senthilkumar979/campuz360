import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import { Button, CampusToastForm, Card, DialogFormFooter, FormModal, ModuleChrome } from '@campuz360/ui';
import { savePrefsAction } from '../actions';
import { loadCampusInboxPreview } from '../../lib/inbox-preview';
import { CONNECT_NAV } from '../../lib/nav';

export default async function SettingsPage() {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const supabase = await createClient();
  const { data: prefs } = await supabase.from('connect_preferences').select('*').eq('user_id', user.id).maybeSingle();

  const fields = [
    ['email_workflow', 'Email · Workflow', prefs?.email_workflow ?? true],
    ['email_announcements', 'Email · Announcements', prefs?.email_announcements ?? true],
    ['email_events', 'Email · Events', prefs?.email_events ?? true],
    ['inapp_workflow', 'In-app · Workflow', prefs?.inapp_workflow ?? true],
    ['inapp_announcements', 'In-app · Announcements', prefs?.inapp_announcements ?? true],
    ['inapp_events', 'In-app · Events', prefs?.inapp_events ?? true],
  ] as const;
  const permissions = await getUserPermissions(user.id);
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome title="Connect" moduleId="connect" color="#33c2f1" homeHref="/connect" currentPath="/connect/settings" nav={CONNECT_NAV} permissions={permissions} {...inbox}>
      <h1 className="mb-4 text-2xl font-extrabold sm:text-3xl">Notification preferences</h1>
      <Card className="mb-4">
        <ul className="space-y-2">
          {fields.map(([name, label, checked]) => (
            <li key={name} className="flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold">{label}</span>
              <span className="text-mut">{checked ? 'On' : 'Off'}</span>
            </li>
          ))}
        </ul>
      </Card>
      <FormModal label="Edit preferences" title="Edit preferences" description="Choose email and in-app channels for campus updates.">
        <CampusToastForm
          action={savePrefsAction}
          className="space-y-3"
          loading="Saving preferences..."
          success={{ title: 'Preferences saved', description: 'Your campus notification channels are updated.' }}
          error={{ title: 'Could not save preferences', description: 'Please try again in a moment.' }}
        >
          {fields.map(([name, label, checked]) => (
            <label key={name} className="flex min-h-10 items-center gap-3 py-1 text-sm font-semibold">
              <input type="checkbox" name={name} defaultChecked={Boolean(checked)} />
              {label}
            </label>
          ))}
          <DialogFormFooter primary={<Button type="submit">Save preferences</Button>} />
        </CampusToastForm>
      </FormModal>
    </ModuleChrome>
  );
}
