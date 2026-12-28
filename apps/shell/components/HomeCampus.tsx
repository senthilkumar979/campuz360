import { Badge, CampusDateStamp, Card, EmptyState, formatCampusDateTime } from '@campuz360/ui';
import type { DashboardAnnouncement } from '../lib/dashboard-connect';
import type { DashboardEvent } from '../lib/dashboard-pulse';

interface HomeCampusProps {
  announcements: DashboardAnnouncement[];
  events: DashboardEvent[];
  showAnnouncements: boolean;
  showEvents: boolean;
}

export const HomeCampus = ({ announcements, events, showAnnouncements, showEvents }: HomeCampusProps) => {
  if (!showAnnouncements && !showEvents) return null;
  return (
    <section className="mb-8 grid gap-4 lg:grid-cols-2">
      {showAnnouncements ? <AnnouncementList announcements={announcements} /> : null}
      {showEvents ? <EventList events={events} /> : null}
    </section>
  );
};

const AnnouncementList = ({ announcements }: { announcements: DashboardAnnouncement[] }) => (
  <Card accent="#33c2f1" className="h-full">
    <SectionHead title="Latest announcements" href="/connect" action="Open Connect" />
    {announcements.length === 0 ? (
      <EmptyState title="No announcements yet" description="Campus notices will show up here." />
    ) : (
      <ul className="mt-4 space-y-3">
        {announcements.map((item) => (
          <li key={item.id}>
            <a href="/connect" className="block rounded-2xl border border-line/80 px-4 py-3 text-ink hover:border-primary/40">
              <span className="flex items-start justify-between gap-3">
                <span>
                  <span className="block text-sm font-semibold">{item.title}</span>
                  <span className="mt-1 block text-xs text-mut">{item.excerpt || formatCampusDateTime(item.published_at)}</span>
                </span>
                <CampusDateStamp value={item.published_at} variant="compact" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

const EventList = ({ events }: { events: DashboardEvent[] }) => (
  <Card accent="#0369a1" className="h-full">
    <SectionHead title="Upcoming events" href="/pulse/calendar" action="Open calendar" />
    {events.length === 0 ? (
      <EmptyState title="No upcoming events" description="The campus calendar is clear for now." />
    ) : (
      <ul className="mt-4 space-y-3">
        {events.map((event) => (
          <li key={event.id}>
            <a href={`/pulse/events/${event.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-line/80 px-4 py-3 text-ink hover:border-primary/40">
              <span>
                <span className="block text-sm font-semibold">{event.title}</span>
                <span className="mt-1 block text-xs text-mut">{event.location}</span>
                {event.registration ? <Badge className="mt-2">{event.registration}</Badge> : null}
              </span>
              <CampusDateStamp value={event.starts_at} variant="compact" />
            </a>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

const SectionHead = ({ title, href, action }: { title: string; href: string; action: string }) => (
  <div className="flex items-center justify-between gap-3">
    <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
    <a href={href} className="text-xs font-semibold text-primary-dark hover:underline">
      {action}
    </a>
  </div>
);
