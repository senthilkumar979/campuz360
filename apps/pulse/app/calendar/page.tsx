import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import { ModuleChrome, PageIntro, formatCampusMonthYear, formatCampusWeekHeading } from '@campuz360/ui';
import { EventCalendar } from '@/components/EventCalendar';
import { addDays, parseCalendarDate, startOfWeek, toDateKey } from '@/lib/calendar';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { PULSE_COLOR, PULSE_NAV } from '@/lib/nav';

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const view = params.view === 'week' ? 'week' : 'month';
  const date = parseCalendarDate(params.date);
  const supabase = await createClient();
  const { data: events } = await supabase.from('pulse_events').select('id, title, starts_at').order('starts_at');
  const permissions = await getUserPermissions(user.id);
  const step = view === 'week' ? 7 : 0;
  const previous = view === 'week' ? addDays(date, -7) : new Date(date.getFullYear(), date.getMonth() - 1, 1);
  const next = view === 'week' ? addDays(date, step) : new Date(date.getFullYear(), date.getMonth() + 1, 1);
  const heading = view === 'week' ? formatCampusWeekHeading(startOfWeek(date)) : formatCampusMonthYear(date);
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome title="Pulse" moduleId="pulse" color={PULSE_COLOR} homeHref="/pulse" currentPath="/pulse/calendar" nav={PULSE_NAV} permissions={permissions} {...inbox}>
      <PageIntro
        kicker="Pulse"
        title="Event calendar"
        description="Move through the campus schedule in month or week view."
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={`/pulse/calendar?view=month&date=${toDateKey(date)}`} className={`rounded-xl px-3 py-2 text-sm font-semibold ${view === 'month' ? 'bg-ink text-white' : 'border border-line bg-card text-ink hover:border-primary'}`}>
              Month
            </a>
            <a href={`/pulse/calendar?view=week&date=${toDateKey(date)}`} className={`rounded-xl px-3 py-2 text-sm font-semibold ${view === 'week' ? 'bg-ink text-white' : 'border border-line bg-card text-ink hover:border-primary'}`}>
              Week
            </a>
          </div>
        }
      />
      <div className="mb-4 grid grid-cols-2 items-center gap-2 rounded-2xl border border-line bg-card px-3 py-3 shadow-sm sm:flex sm:flex-wrap sm:justify-between sm:gap-3 sm:px-4">
        <a href={`/pulse/calendar?view=${view}&date=${toDateKey(previous)}`} className="rounded-xl border border-line px-3 py-2 text-center text-sm font-semibold text-ink hover:border-primary">
          Previous
        </a>
        <p className="order-first col-span-2 break-words text-center text-base font-extrabold tracking-tight text-ink sm:order-none sm:text-left">{heading}</p>
        <a href={`/pulse/calendar?view=${view}&date=${toDateKey(next)}`} className="rounded-xl border border-line px-3 py-2 text-center text-sm font-semibold text-ink hover:border-primary">
          Next
        </a>
      </div>
      <EventCalendar view={view} date={date} events={events ?? []} />
    </ModuleChrome>
  );
}
