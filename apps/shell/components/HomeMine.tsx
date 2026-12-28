import { Badge, Card, EmptyState, formatCampusDate, formatCampusDateRange } from '@campuz360/ui';
import type { DashboardCommunity } from '../lib/dashboard-sphere';
import type { DashboardHousing } from '../lib/dashboard-residence';
import type { DashboardLeave } from '../lib/dashboard-leave';
import { leaveStatusLabel } from '../lib/dashboard-leave';
import type { DashboardEvent } from '../lib/dashboard-pulse';

interface HomeMineProps {
  leave: DashboardLeave[];
  housing: DashboardHousing | null;
  communities: DashboardCommunity[];
  registrations: DashboardEvent[];
  organized: DashboardEvent[];
  showLeave: boolean;
  showHousing: boolean;
  showCommunities: boolean;
  showRegistrations: boolean;
  showOrganized: boolean;
}

export const HomeMine = (props: HomeMineProps) => {
  if (!props.showLeave && !props.showHousing && !props.showCommunities && !props.showRegistrations && !props.showOrganized) {
    return null;
  }
  return (
    <section className="mb-8">
      <div className="mb-4">
        <h2 className="text-2xl font-extrabold tracking-tight">My campus</h2>
        <p className="mt-1 text-sm text-mut">Leave, housing, registrations, and communities tied to your account.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {props.showLeave ? <LeaveCard leave={props.leave} /> : null}
        {props.showHousing ? <HousingCard housing={props.housing} /> : null}
        {props.showRegistrations ? <RegistrationCard events={props.registrations} /> : null}
        {props.showOrganized ? <OrganizedCard events={props.organized} /> : null}
        {props.showCommunities ? <CommunityCard communities={props.communities} /> : null}
      </div>
    </section>
  );
};

const LeaveCard = ({ leave }: { leave: DashboardLeave[] }) => (
  <Card accent="#0095c7">
    <SectionHead title="Open leave" href="/flow" action="Open Flow" />
    {leave.length === 0 ? (
      <EmptyState className="mt-4" title="No open leave" description="Submitted requests will appear here while they are in review." />
    ) : (
      <ul className="mt-4 space-y-3">
        {leave.map((request) => (
          <li key={request.id}>
            <a href={`/flow/requests/${request.id}`} className="block rounded-2xl border border-line/80 px-4 py-3 text-ink hover:border-primary/40">
              <span className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">{request.reason}</span>
                <Badge tone="warn">{leaveStatusLabel(request.status)}</Badge>
              </span>
              <span className="mt-1 block text-xs text-mut">{formatCampusDateRange(request.date_from, request.date_to)}</span>
            </a>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

const HousingCard = ({ housing }: { housing: DashboardHousing | null }) => (
  <Card accent="#0284c7">
    <SectionHead title="Housing" href="/residence" action="Open Residence" />
    {housing ? (
      <a href="/residence" className="mt-4 block rounded-2xl border border-line/80 px-4 py-3 text-ink hover:border-primary/40">
        <span className="block text-sm font-semibold">
          {housing.building} · Room {housing.room}
        </span>
        <span className="mt-1 block text-xs text-mut">Allocated from {formatCampusDate(housing.start_date)}</span>
      </a>
    ) : (
      <EmptyState className="mt-4" title="No current allocation" description="Housing details appear here after a room is assigned." />
    )}
  </Card>
);

const RegistrationCard = ({ events }: { events: DashboardEvent[] }) => (
  <Card accent="#0369a1">
    <SectionHead title="My events" href="/pulse" action="Open Pulse" />
    {events.length === 0 ? (
      <EmptyState className="mt-4" title="No upcoming registrations" description="Events you join will show up here." />
    ) : (
      <EventLinks events={events} />
    )}
  </Card>
);

const OrganizedCard = ({ events }: { events: DashboardEvent[] }) => (
  <Card accent="#0369a1">
    <SectionHead title="Events I organize" href="/pulse" action="Open Pulse" />
    {events.length === 0 ? (
      <EmptyState className="mt-4" title="No upcoming organized events" description="Events you create will show up here." />
    ) : (
      <EventLinks events={events} />
    )}
  </Card>
);

const CommunityCard = ({ communities }: { communities: DashboardCommunity[] }) => (
  <Card accent="#0ea5a4">
    <SectionHead title="Communities" href="/sphere" action="Open Sphere" />
    {communities.length === 0 ? (
      <EmptyState className="mt-4" title="No communities yet" description="Join a community to see it on your desk." />
    ) : (
      <ul className="mt-4 flex flex-wrap gap-2">
        {communities.map((community) => (
          <li key={community.id}>
            <a href={`/sphere/communities/${community.id}`} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm font-semibold text-ink hover:border-primary">
              {community.name}
              <Badge>{community.role}</Badge>
            </a>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

const EventLinks = ({ events }: { events: DashboardEvent[] }) => (
  <ul className="mt-4 space-y-3">
    {events.map((event) => (
      <li key={event.id}>
        <a href={`/pulse/events/${event.id}`} className="block rounded-2xl border border-line/80 px-4 py-3 text-ink hover:border-primary/40">
          <span className="block text-sm font-semibold">{event.title}</span>
          <span className="mt-1 block text-xs text-mut">{event.location}</span>
        </a>
      </li>
    ))}
  </ul>
);

const SectionHead = ({ title, href, action }: { title: string; href: string; action: string }) => (
  <div className="flex items-center justify-between gap-3">
    <h3 className="text-lg font-extrabold tracking-tight">{title}</h3>
    <a href={href} className="text-xs font-semibold text-primary-dark hover:underline">
      {action}
    </a>
  </div>
);
