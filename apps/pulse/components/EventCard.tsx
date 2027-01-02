import type { ReactNode } from 'react';
import { Badge, CampusDateStamp, ItemCard, RichTextView, formatCampusTime } from '@campuz360/ui';
import {
  eventFillPercent,
  eventIsFull,
  eventSeatsLeft,
  eventStatus,
  eventStatusLabel,
  eventStatusTone,
} from '../lib/event-display';
import { PULSE_COLOR } from '../lib/nav';

export interface PulseEventCardData {
  id: string;
  title: string;
  description: string;
  location: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
}

interface EventCardProps {
  event: PulseEventCardData;
  registered: number;
  actions?: ReactNode;
}

export const EventCard = ({ event, registered, actions }: EventCardProps) => {
  const status = eventStatus(event.starts_at, event.ends_at, registered, event.capacity);
  const seatsLeft = eventSeatsLeft(registered, event.capacity);

  return (
    <ItemCard
      accent={PULSE_COLOR}
      eyebrow="Campus event"
      title={<span className="block break-words">{event.title}</span>}
      meta={<span className="block break-words">{event.location}</span>}
      actions={actions}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <CampusDateStamp value={event.starts_at} variant="compact" label="Starts" />
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={eventStatusTone(status)}>{eventStatusLabel(status)}</Badge>
          <Badge>
            {registered}/{event.capacity}
          </Badge>
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5 text-sm">
          <p className="text-xs text-mut">
            Ends {formatCampusTime(event.ends_at)} · {seatsLeft === 1 ? '1 seat left' : `${seatsLeft} seats left`}
          </p>
          <RichTextView value={event.description} className="min-w-0 break-words text-ink/90" />
        </div>
        <EventSeatMeter registered={registered} capacity={event.capacity} full={eventIsFull(registered, event.capacity)} />
      </div>
    </ItemCard>
  );
};

const EventSeatMeter = ({
  registered,
  capacity,
  full,
}: {
  registered: number;
  capacity: number;
  full: boolean;
}) => {
  const percent = eventFillPercent(registered, capacity);
  return (
    <div className="w-full shrink-0 sm:w-36">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mut">Seats</p>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
        <div
          className={`h-full rounded-full ${full ? 'bg-warn' : 'bg-primary'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-mut">
        {registered} registered · {percent}% full
      </p>
    </div>
  );
};
