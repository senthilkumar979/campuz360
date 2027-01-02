import Link from 'next/link';
import { Button, CampusToastForm, DataTable, EmptyState, type SortDir } from '@campuz360/ui';
import { registerAction } from '../app/actions';
import { eventRegisteredCount } from '../lib/event-display';
import { EventCard, type PulseEventCardData } from './EventCard';
import { EventSeatCell, EventStatusCell, EventTitleCell, EventWhenCell } from './EventTableCells';

export type PulseEventRow = PulseEventCardData & {
  pulse_registrations?: { count: number }[];
};

interface PulseEventBoardProps {
  events: PulseEventRow[];
  view: string;
  sort: string;
  dir: SortDir;
  sortHref: (column: 'title' | 'starts_at' | 'location' | 'capacity', fallback: 'asc' | 'desc') => string;
}

export const PulseEventBoard = ({ events, view, sort, dir, sortHref }: PulseEventBoardProps) => {
  if (!events.length) {
    return <EmptyState title="No events found" description="Try another search or check back later." />;
  }

  if (view === 'cards') {
    return (
      <div className="space-y-3">
        {events.map((event) => {
          const registered = eventRegisteredCount(event);
          return (
            <EventCard
              key={event.id}
              event={event}
              registered={registered}
              actions={<EventActions event={event} registered={registered} />}
            />
          );
        })}
      </div>
    );
  }

  return (
    <DataTable
      caption="Events"
      columns={[
        { id: 'title', header: 'Event', sortable: true, sortHref: sortHref('title', 'asc'), sortDirection: sort === 'title' ? dir : false },
        { id: 'starts', header: 'When', sortable: true, sortHref: sortHref('starts_at', 'asc'), sortDirection: sort === 'starts_at' ? dir : false },
        { id: 'location', header: 'Location', sortable: true, sortHref: sortHref('location', 'asc'), sortDirection: sort === 'location' ? dir : false },
        { id: 'capacity', header: 'Seats', sortable: true, sortHref: sortHref('capacity', 'asc'), sortDirection: sort === 'capacity' ? dir : false },
        { id: 'status', header: 'Status' },
        { id: 'actions', header: 'Actions' },
      ]}
      rows={events.map((event) => {
        const registered = eventRegisteredCount(event);
        return {
          id: event.id,
          cells: {
            title: <EventTitleCell event={event} />,
            starts: <EventWhenCell event={event} />,
            location: <p className="font-medium text-ink">{event.location}</p>,
            capacity: <EventSeatCell registered={registered} capacity={event.capacity} />,
            status: <EventStatusCell event={event} registered={registered} />,
            actions: <EventActions event={event} registered={registered} />,
          },
          sortValues: {
            title: event.title,
            starts: event.starts_at,
            location: event.location,
            capacity: event.capacity,
          },
        };
      })}
    />
  );
};

const EventActions = ({ event, registered }: { event: PulseEventRow; registered: number }) => {
  const full = registered >= event.capacity;
  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
      <Button asChild size="sm" variant="outline" className="w-full sm:w-auto">
        <Link href={`/events/${event.id}`}>Details</Link>
      </Button>
      <CampusToastForm
        action={registerAction}
        className="w-full sm:w-auto"
        loading="Registering..."
        success={{ title: full ? 'Waitlisted' : 'You are registered', description: event.title }}
        error={{ title: 'Could not register', description: 'Please try again in a moment.' }}
      >
        <input type="hidden" name="eventId" value={event.id} />
        <Button type="submit" size="sm" className="w-full sm:w-auto">
          {full ? 'Join waiting list' : 'Register'}
        </Button>
      </CampusToastForm>
    </div>
  );
};
