import {
  Badge,
  CampusDateStamp,
  DataTable,
  EmptyState,
  ItemCard,
  RichTextView,
} from '@campuz360/ui';
import { CommunityActions, type CommunityRow } from './CommunityActions';
import { CommunityNameCell } from './CommunityNameCell';

export type SphereSort = 'name' | 'is_private' | 'created_at';

export function CommunitiesList({
  communities,
  membershipStatusByCommunity,
  view,
  sort,
  dir,
  sortHref,
}: {
  communities: CommunityRow[];
  membershipStatusByCommunity: Map<string, string>;
  view: 'cards' | 'table';
  sort: SphereSort;
  dir: 'asc' | 'desc';
  sortHref: (column: SphereSort, fallback: 'asc' | 'desc') => string;
}) {
  if (!communities.length) {
    return (
      <EmptyState
        title="No communities found"
        description="Create one or try a different search."
      />
    );
  }

  if (view === 'cards') {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {communities.map((community) => (
          <ItemCard
            key={community.id}
            accent="#0ea5a4"
            eyebrow="Community"
            title={community.name}
            badge={<Badge>{community.sphere_memberships?.[0]?.count ?? 0} members</Badge>}
            aside={
              <CampusDateStamp value={community.created_at} variant="compact" label="Created" />
            }
            actions={
              <>
                <CommunityActions
                  community={community}
                  membershipStatus={membershipStatusByCommunity.get(community.id)}
                />
                {community.is_private ? (
                  <Badge tone="warn">Private</Badge>
                ) : (
                  <Badge tone="success">Public</Badge>
                )}
              </>
            }
          >
            <RichTextView value={community.description} className="text-mut" />
          </ItemCard>
        ))}
      </div>
    );
  }

  return (
    <DataTable
      caption="Communities"
      columns={[
        {
          id: 'name',
          header: 'Name',
          sortable: true,
          sortHref: sortHref('name', 'asc'),
          sortDirection: sort === 'name' ? dir : false,
        },
        { id: 'members', header: 'Members' },
        {
          id: 'visibility',
          header: 'Visibility',
          sortable: true,
          sortHref: sortHref('is_private', 'asc'),
          sortDirection: sort === 'is_private' ? dir : false,
        },
        {
          id: 'created',
          header: 'Created',
          sortable: true,
          sortHref: sortHref('created_at', 'desc'),
          sortDirection: sort === 'created_at' ? dir : false,
        },
        { id: 'actions', header: 'Actions' },
      ]}
      rows={communities.map((community) => ({
        id: community.id,
        cells: {
          name: (
            <CommunityNameCell
              id={community.id}
              name={community.name}
              description={community.description}
            />
          ),
          members: community.sphere_memberships?.[0]?.count ?? 0,
          visibility: community.is_private ? (
            <Badge tone="warn">Private</Badge>
          ) : (
            <Badge tone="success">Public</Badge>
          ),
          created: <CampusDateStamp value={community.created_at} variant="compact" />,
          actions: (
            <div className="flex flex-wrap gap-2">
              <CommunityActions
                community={community}
                membershipStatus={membershipStatusByCommunity.get(community.id)}
              />
            </div>
          ),
        },
        sortValues: {
          name: community.name,
          visibility: community.is_private ? 1 : 0,
          created: community.created_at ?? '',
        },
      }))}
    />
  );
}
