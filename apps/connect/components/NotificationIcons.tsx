import type { NotificationCategory } from '../lib/notifications';

const iconClass = 'h-4 w-4';

export const BellIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M10 3.2a4.3 4.3 0 0 1 4.3 4.3v2.1c0 .8.3 1.6.8 2.2l.7.8H4.2l.7-.8c.5-.6.8-1.4.8-2.2V7.5A4.3 4.3 0 0 1 10 3.2Z" />
    <path d="M8.2 15.2a1.8 1.8 0 0 0 3.6 0" strokeLinecap="round" />
  </svg>
);

export const CheckIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="m4.8 10.2 3.2 3.2 7.2-7.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const TrashIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M4.5 6.2h11M8 6.2V4.8h4v1.4M6.2 6.2l.6 9.2h6.4l.6-9.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const OpenIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M8 5.2H5.4A1.4 1.4 0 0 0 4 6.6v8A1.4 1.4 0 0 0 5.4 16h8a1.4 1.4 0 0 0 1.4-1.4V12" strokeLinecap="round" />
    <path d="M11 4h5v5M10.2 9.8 16 4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const InboxIcon = ({ className = 'h-7 w-7' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M4 13.5 6.2 6.8A2 2 0 0 1 8.1 5.5h7.8a2 2 0 0 1 1.9 1.3L20 13.5" />
    <path d="M4 13.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3.5h-4.2a3.8 3.8 0 0 1-7.6 0H4Z" />
  </svg>
);

export const WorkflowIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <rect x="4" y="3.5" width="12" height="13" rx="2" />
    <path d="M7 8h6M7 11h4" strokeLinecap="round" />
  </svg>
);

export const AnnouncementIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M4.5 8.2v3.6h2.2L12 15V5L6.7 8.2H4.5Z" strokeLinejoin="round" />
    <path d="M14.2 7.4a3.2 3.2 0 0 1 0 5.2" strokeLinecap="round" />
  </svg>
);

export const EventIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <rect x="3.5" y="4.5" width="13" height="12" rx="2" />
    <path d="M3.5 8.2h13M7 3.5v2.4M13 3.5v2.4" strokeLinecap="round" />
  </svg>
);

export const SystemIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <circle cx="10" cy="10" r="6.2" />
    <path d="M10 8.8v4.1M10 6.6h.01" strokeLinecap="round" />
  </svg>
);

export const UnreadIcon = ({ className = 'h-2.5 w-2.5' }: { className?: string }) => (
  <svg viewBox="0 0 12 12" className={className} aria-hidden="true">
    <circle cx="6" cy="6" r="5" fill="currentColor" />
  </svg>
);

export const ReadIcon = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M3.8 10.4s2.4-4.2 6.2-4.2 6.2 4.2 6.2 4.2-2.4 4.2-6.2 4.2-6.2-4.2-6.2-4.2Z" />
    <circle cx="10" cy="10.4" r="1.7" />
  </svg>
);

export const CategoryIcon = ({ category, className }: { category: NotificationCategory; className?: string }) => {
  if (category === 'workflow') return <WorkflowIcon className={className} />;
  if (category === 'announcements') return <AnnouncementIcon className={className} />;
  if (category === 'events') return <EventIcon className={className} />;
  return <SystemIcon className={className} />;
};
