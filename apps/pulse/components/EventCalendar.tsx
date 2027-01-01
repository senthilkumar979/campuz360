import { EmptyState, campusDateKey, formatCampusDate, formatCampusTime } from '@campuz360/ui';
import {
  addDays,
  monthGrid,
  sortedEventDays,
  startOfWeek,
  toDateKey,
  type CalendarEvent,
} from '../lib/calendar';

interface EventCalendarProps {
  view: 'month' | 'week';
  date: Date;
  events: CalendarEvent[];
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const EventCalendar = ({ view, date, events }: EventCalendarProps) => {
  const allDayGroups = sortedEventDays(events);
  if (allDayGroups.length === 0) {
    return (
      <EmptyState
        title="No events scheduled"
        description="Check back later for upcoming campus events."
      />
    );
  }

  const grouped = new Map(allDayGroups.map((group) => [group.dayKey, group.events]));
  const todayKey = campusDateKey();
  const days = view === 'week' ? Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(date), index)) : monthGrid(date);
  const periodDays =
    view === 'week'
      ? days
      : days.filter((day) => day.getMonth() === date.getMonth() && day.getFullYear() === date.getFullYear());
  const periodKeys = new Set(periodDays.map(toDateKey));
  const agendaGroups = allDayGroups.filter((group) => periodKeys.has(group.dayKey));

  return (
    <>
      <div className="space-y-4 md:hidden">
        {agendaGroups.length === 0 ? (
          <EmptyState
            title={view === 'week' ? 'No events this week' : 'No events this month'}
            description="Try another period or check back later."
          />
        ) : (
          agendaGroups.map((group) => (
            <section
              key={group.dayKey}
              className={`rounded-2xl border border-line p-4 ${group.dayKey === todayKey ? 'bg-primary/5' : 'bg-white'}`}
            >
              <h2 className={`text-sm font-extrabold ${group.dayKey === todayKey ? 'text-primary-dark' : 'text-ink'}`}>
                {formatCampusDate(group.dayKey)}
              </h2>
              <ul className="mt-3 space-y-2">
                {group.events.map((event) => (
                  <li key={event.id}>
                    <a
                      href={`/pulse/events/${event.id}`}
                      className="block rounded-xl bg-primary/10 px-3 py-2 text-sm font-semibold text-primary-dark hover:bg-primary/20"
                    >
                      <span className="mr-2 text-xs text-mut">{formatCampusTime(event.starts_at)}</span>
                      <span>{event.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
      <div className="hidden overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)] md:block">
        <div className="grid grid-cols-7 border-b border-line bg-bg">
          {WEEKDAYS.map((label) => (
            <div key={label} className="px-2 py-3 text-center text-xs font-semibold uppercase tracking-[0.14em] text-mut">
              {label}
            </div>
          ))}
        </div>
        <div className={`grid grid-cols-7 ${view === 'week' ? 'min-h-[28rem]' : ''}`}>
          {days.map((day) => {
            const key = toDateKey(day);
            const items = grouped.get(key) ?? [];
            const inMonth = view === 'week' || day.getMonth() === date.getMonth();
            return (
              <div
                key={key}
                className={`min-h-28 border-b border-r border-line p-2 ${inMonth ? 'bg-white' : 'bg-bg/70'} ${key === todayKey ? 'bg-primary/5' : ''}`}
              >
                <p className={`text-xs font-bold ${key === todayKey ? 'text-primary-dark' : 'text-ink'}`}>{day.getDate()}</p>
                <ul className="mt-2 space-y-1">
                  {items.slice(0, view === 'week' ? 8 : 3).map((event) => (
                    <li key={event.id}>
                      <a
                        href={`/pulse/events/${event.id}`}
                        className="block truncate rounded-lg bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary-dark hover:bg-primary/20"
                      >
                        {formatCampusTime(event.starts_at)} {event.title}
                      </a>
                    </li>
                  ))}
                  {items.length > (view === 'week' ? 8 : 3) ? (
                    <li className="px-1 text-[11px] font-semibold text-mut">+{items.length - (view === 'week' ? 8 : 3)} more</li>
                  ) : null}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};
