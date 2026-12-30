import { redirect } from 'next/navigation';
import { NEXUS_LOGIN_PATH, shellUrl } from '@campuz360/auth';
import { createClient, getUser, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import {
  Badge,
  Button,
  CampusDateStamp,
  EmptyState,
  ItemCard,
  ListPagination,
  ListToolbar,
  ModuleChrome,
  PageIntro,
  buildQueryHref,
  listRange,
  listTotalPages,
  parseListQuery,
} from '@campuz360/ui';
import { ChangeRequestActions } from '../../components/ChangeRequestActions';
import { isProfileActive } from '../../lib/active-user';
import { changeRequestBadgeTone, parseChangeRequestFilter } from '../../lib/change-requests';
import { loadChangeRequests } from '../../lib/change-requests-data';
import { loadCampusInboxPreview } from '../../lib/inbox-preview';
import { RESIDENCE_NAV } from '../../lib/nav';

export default async function ChangeRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; status?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const isActive = await isProfileActive(user.id);
  if (!isActive) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const params = await searchParams;
  const [permissions, isAdmin, inbox] = await Promise.all([
    getUserPermissions(user.id),
    userHasPermission(user.id, 'residence.admin'),
    loadCampusInboxPreview(user.id),
  ]);
  const statusFilter = parseChangeRequestFilter(params.status);
  const { page, pageSize } = parseListQuery(params);
  const { from, to } = listRange(page, pageSize);

  const supabase = await createClient();
  const { requests, totalCount, hasError, residentNames } = await loadChangeRequests(supabase, {
    userId: user.id,
    isAdmin,
    statusFilter,
    from,
    to,
  });
  const totalPages = listTotalPages(totalCount, pageSize);
  const paginationParams = isAdmin ? { pageSize, status: statusFilter } : { pageSize };

  if (!hasError && totalCount > 0 && page > totalPages) {
    redirect(buildQueryHref('/change-requests', { ...paginationParams, page: totalPages }));
  }

  return (
    <ModuleChrome
      title="Residence"
      moduleId="residence"
      color="#0284c7"
      homeHref="/residence"
      currentPath="/residence/change-requests"
      nav={RESIDENCE_NAV}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Residence"
        title="Room changes"
        description={
          isAdmin
            ? 'Approve or reject pending room-change requests. Approval updates status only; allocate rooms from Housing.'
            : 'Track the status of your room-change requests.'
        }
        actions={
          isAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" variant={statusFilter === 'pending' ? 'primary' : 'outline'}>
                <a href={buildQueryHref('/residence/change-requests', { status: 'pending', pageSize })}>Pending</a>
              </Button>
              <Button asChild size="sm" variant={statusFilter === 'all' ? 'primary' : 'outline'}>
                <a href={buildQueryHref('/residence/change-requests', { status: 'all', pageSize })}>All</a>
              </Button>
            </div>
          ) : (
            <Button asChild size="sm" variant="outline">
              <a href="/residence">Back to Housing</a>
            </Button>
          )
        }
      />
      {!hasError ? (
        <ListToolbar
          action="/residence/change-requests"
          pageSize={pageSize}
          totalCount={totalCount}
          noun="requests"
          hidden={isAdmin ? { status: statusFilter } : undefined}
        />
      ) : null}
      {hasError ? (
        <EmptyState
          title="Could not load room-change requests"
          description="Please refresh or try again in a moment."
        />
      ) : !requests.length ? (
        <EmptyState
          title={isAdmin && statusFilter === 'pending' ? 'No pending requests' : 'No room-change requests'}
          description={
            isAdmin
              ? statusFilter === 'pending'
                ? 'All submitted room-change requests have been reviewed.'
                : 'Requests submitted by residents will appear here.'
              : 'Submit a request from the Housing page to see updates here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {requests.map((request) => {
            const residentName = isAdmin ? (residentNames.get(request.resident_id) ?? 'Resident') : 'Your request';
            const isPending = request.status === 'pending';
            return (
              <ItemCard
                key={request.id}
                accent="#0284c7"
                eyebrow={isAdmin ? 'Room change request' : 'My request'}
                title={residentName}
                meta={request.reason}
                aside={<CampusDateStamp value={request.created_at} variant="compact" label="Requested" />}
                badge={<Badge tone={changeRequestBadgeTone(request.status)}>{request.status}</Badge>}
                actions={
                  isAdmin && isPending ? (
                    <ChangeRequestActions requestId={request.id} residentName={residentName} />
                  ) : null
                }
              />
            );
          })}
        </div>
      )}
      {!hasError ? (
        <ListPagination
          pathname="/residence/change-requests"
          page={page}
          pageSize={pageSize}
          totalCount={totalCount}
          params={paginationParams}
          noun="requests"
        />
      ) : null}
    </ModuleChrome>
  );
}
