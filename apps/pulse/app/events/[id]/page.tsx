import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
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
import { cancelRegistrationAction, markAttendedAction, registerAction, updateLocationAction } from '@/app/actions';
import { canManageEvent } from '@/lib/event-auth';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { PULSE_COLOR, PULSE_NAV } from '@/lib/nav';

type AttendeeRow = {
  id: string;
  user_id: string;
  status: string;
  profiles?: { display_name?: string | null } | { display_name?: string | null }[] | null;
};

export default async function EventDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: event }, permissions, inbox] = await Promise.all([
    supabase.from('pulse_events').select('*').eq('id', id).maybeSingle(),
    getUserPermissions(user.id),
    loadCampusInboxPreview(user.id),
  ]);
  const canManage = canManageEvent(event, user.id, permissions);
  const { data: mine } = await supabase
    .from('pulse_registrations')
    .select('id, event_id, user_id, status')
    .eq('event_id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  const attendeeRegs: AttendeeRow[] = canManage
    ? (
        (
          await supabase
            .from('pulse_registrations')
            .select('id, user_id, status, profiles:user_id(display_name)')
            .eq('event_id', id)
        ).data as AttendeeRow[] | null
      ) ?? []
    : [];

  return (
    <ModuleChrome title="Pulse" moduleId="pulse" color={PULSE_COLOR} homeHref="/pulse" currentPath="/pulse" nav={PULSE_NAV} permissions={permissions} {...inbox}>
      <h1 className="mb-2 break-words text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{event?.title}</h1>
      <RichTextView value={event?.description} className="min-w-0 break-words text-mut" />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {event ? <CampusDateStamp value={event.starts_at} label="Starts" /> : null}
        {event ? <CampusDateStamp value={event.ends_at} label="Ends" /> : null}
        <p className="min-w-0 break-words text-sm text-ink">{event?.location}</p>
        <CampusCopyButton
          value={`/pulse/events/${id}`}
          label="Copy event link"
          title="Event link ready"
          description="Copy this event page to share it."
        />
      </div>
      <div className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {mine && mine.status !== 'cancelled' ? (
          <>
            <Badge className="self-start sm:self-auto">{mine.status}</Badge>
            <CampusToastForm
              action={cancelRegistrationAction}
              className="w-full sm:w-auto"
              loading="Cancelling registration..."
              success={{
                title: 'Registration cancelled',
                description: 'Your registration has been cancelled successfully. Re-registration is not allowed for this event.',
                tone: 'info',
              }}
              error={{ title: 'Could not cancel registration', description: 'Please try again in a moment.' }}
            >
              <input type="hidden" name="eventId" value={id} />
              <Button type="submit" size="sm" variant="danger" className="w-full sm:w-auto">Cancel registration</Button>
            </CampusToastForm>
          </>
        ) : (
          <CampusToastForm
            action={registerAction}
            className="w-full sm:w-auto"
            loading="Registering..."
            success={{ title: 'You are registered', description: event?.title }}
            error={{ title: 'Could not register', description: 'Please try again in a moment.' }}
          >
            <input type="hidden" name="eventId" value={id} />
            <Button type="submit" size="sm" className="w-full sm:w-auto">Register</Button>
          </CampusToastForm>
        )}
      </div>
      {event && canManage ? (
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
              <Input name="location" aria-label="Event location" defaultValue={event.location ?? ''} required />
              <DialogFormFooter primary={<Button type="submit">Save location</Button>} />
            </CampusToastForm>
          </FormModal>
          <h2 className="mb-2 mt-6 font-bold text-ink">Attendees</h2>
          {attendeeRegs.map((r) => {
            const displayName = Array.isArray(r.profiles)
              ? r.profiles[0]?.display_name
              : r.profiles?.display_name;
            return (
              <div
                key={r.id}
                className="mb-3 flex flex-col gap-2 border-b border-line/70 pb-3 last:mb-0 last:border-b-0 last:pb-0 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="min-w-0 break-words text-sm font-medium text-ink">{displayName}</span>
                  <Badge>{r.status}</Badge>
                </div>
                {r.status === 'registered' ? (
                  <CampusToastForm
                    action={markAttendedAction}
                    className="w-full sm:w-auto"
                    loading="Recording attendance..."
                    success={{ title: 'Attendance recorded' }}
                    error={{ title: 'Could not mark attendance', description: 'Please try again in a moment.' }}
                  >
                    <input type="hidden" name="registrationId" value={r.id} />
                    <input type="hidden" name="eventId" value={id} />
                    <Button type="submit" size="sm" variant="outline" className="w-full sm:w-auto" aria-label={`Mark ${displayName ?? 'attendee'} attended`}>Attended</Button>
                  </CampusToastForm>
                ) : null}
              </div>
            );
          })}
        </Card>
      ) : null}
    </ModuleChrome>
  );
}
