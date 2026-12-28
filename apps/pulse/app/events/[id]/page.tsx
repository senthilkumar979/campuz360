import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Badge,
  Button,
  CampusCopyButton,
  CampusDateStamp,
  CampusToastForm,
  Card,
  DialogFormFooter,
  FormModal,
  Input,
  ModuleChrome,
  RichTextView,
} from '@campuz360/ui';
import { cancelRegistrationAction, markAttendedAction, registerAction, updateLocationAction } from '../../actions';
import { loadCampusInboxPreview } from '../../../lib/inbox-preview';
import { PULSE_NAV } from '../../../lib/nav';

export default async function EventDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const { id } = await params;
  const canOrganize = await userHasPermission(user.id, 'pulse.organize') || await userHasPermission(user.id, 'pulse.admin');
  const supabase = await createClient();
  const { data: event } = await supabase.from('pulse_events').select('*').eq('id', id).single();
  const { data: regs } = await supabase.from('pulse_registrations').select('*, profiles:user_id(display_name)').eq('event_id', id);
  const mine = (regs ?? []).find((r) => r.user_id === user.id);
  const permissions = await getUserPermissions(user.id);
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome title="Pulse" moduleId="pulse" color="#0369a1" homeHref="/pulse" currentPath="/pulse" nav={PULSE_NAV} permissions={permissions} {...inbox}>
      <h1 className="mb-2 text-3xl font-extrabold">{event?.title}</h1>
      <RichTextView value={event?.description} className="text-mut" />
      <div className="mt-4 flex flex-wrap items-start gap-3">
        {event ? <CampusDateStamp value={event.starts_at} label="Starts" /> : null}
        {event ? <CampusDateStamp value={event.ends_at} label="Ends" /> : null}
        <p className="self-center text-sm text-ink">{event?.location}</p>
        <CampusCopyButton
          value={`/pulse/events/${id}`}
          label="Copy event link"
          title="Event link ready"
          description="Copy this event page to share it."
        />
      </div>
      <div className="mt-4 flex gap-2">
        {mine && mine.status !== 'cancelled' ? (
          <>
            <Badge>{mine.status}</Badge>
            <CampusToastForm
              action={cancelRegistrationAction}
              loading="Cancelling registration..."
              success={{ title: 'Registration cancelled', description: 'You can register again if seats remain.', tone: 'info' }}
              error={{ title: 'Could not cancel registration', description: 'Please try again in a moment.' }}
            >
              <input type="hidden" name="eventId" value={id} />
              <Button type="submit" size="sm" variant="danger">Cancel registration</Button>
            </CampusToastForm>
          </>
        ) : (
          <CampusToastForm
            action={registerAction}
            loading="Registering..."
            success={{ title: 'You are registered', description: event?.title }}
            error={{ title: 'Could not register', description: 'Please try again in a moment.' }}
          >
            <input type="hidden" name="eventId" value={id} />
            <Button type="submit" size="sm">Register</Button>
          </CampusToastForm>
        )}
      </div>
      {canOrganize ? (
        <Card className="mt-6">
          <FormModal label="Update location" className="group">
            <CampusToastForm
              action={updateLocationAction}
              className="space-y-3"
              loading="Saving location..."
              success={{ title: 'Location updated', description: 'Attendees will see the new location.' }}
              error={{ title: 'Could not update location', description: 'Please try again in a moment.' }}
            >
              <input type="hidden" name="eventId" value={id} />
              <Input name="location" aria-label="Event location" defaultValue={event?.location ?? ''} required />
              <DialogFormFooter primary={<Button type="submit">Save location</Button>} />
            </CampusToastForm>
          </FormModal>
          <h2 className="mb-2 mt-6 font-bold">Attendees</h2>
          {(regs ?? []).map((r: any) => (
            <div key={r.id} className="mb-2 flex items-center gap-2">
              <span>{r.profiles?.display_name}</span>
              <Badge>{r.status}</Badge>
              {r.status === 'registered' ? (
                <CampusToastForm
                  action={markAttendedAction}
                  loading="Recording attendance..."
                  success={{ title: 'Attendance recorded' }}
                  error={{ title: 'Could not mark attendance', description: 'Please try again in a moment.' }}
                >
                  <input type="hidden" name="registrationId" value={r.id} />
                  <input type="hidden" name="eventId" value={id} />
                  <Button type="submit" size="sm" variant="outline" aria-label={`Mark ${r.profiles?.display_name ?? 'attendee'} attended`}>Attended</Button>
                </CampusToastForm>
              ) : null}
            </div>
          ))}
        </Card>
      ) : null}
    </ModuleChrome>
  );
}
