import type { ReactNode } from 'react';
import { Badge, CampusDateStamp, ItemCard } from '@campuz360/ui';
import { changeRequestBadgeTone } from '../lib/change-requests';
import type { ChangeRequestRow } from '../lib/change-requests-data';
import { RESIDENCE_ACCENT } from '../lib/nav';

interface ChangeRequestItemCardProps {
  request: ChangeRequestRow;
  eyebrow: string;
  title: string;
  actions?: ReactNode;
}

export const ChangeRequestItemCard = ({
  request,
  eyebrow,
  title,
  actions,
}: ChangeRequestItemCardProps) => (
  <ItemCard
    accent={RESIDENCE_ACCENT}
    eyebrow={eyebrow}
    title={title}
    meta={request.reason}
    aside={<CampusDateStamp value={request.created_at} variant="compact" label="Requested" />}
    badge={<Badge tone={changeRequestBadgeTone(request.status)}>{request.status}</Badge>}
    actions={actions}
  />
);
