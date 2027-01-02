
import { redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions, userHasPermission } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Badge,
  Button,
  CampusDateStamp,
  CampusToastForm,
  EmptyState,
  DialogFormFooter,
  FormDrawer,
  Input,
  ItemCard,
  Label,
  ListPagination,
  ListToolbar,
  ModuleChrome,
  PageIntro,
  RichTextField,
  RichTextView,
  listRange,
  listTotalPages,
  parseListQuery,
} from '@campuz360/ui';
import { reportMaintenanceAction } from '../actions';
import { MaintenanceTicketActions } from '@/components/MaintenanceTicketActions';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { ticketStatusBadgeTone } from '@/lib/maintenance';
import { RESIDENCE_ACCENT, RESIDENCE_NAV } from '@/lib/nav';

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));

  const isStaff =
    (await userHasPermission(user.id, 'residence.maintenance')) ||
    (await userHasPermission(user.id, 'residence.admin'));

  const { page, pageSize } = parseListQuery(await searchParams);
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();

  let query = supabase
    .from('residence_maintenance')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (!isStaff) {
    query = query.eq('resident_id', user.id);
  }

  const { data: tickets, count } = await query;

  const totalCount = count ?? 0;
  const totalPages = listTotalPages(totalCount, pageSize);

  if (totalCount > 0 && page > totalPages) {
    redirect(`/maintenance?pageSize=${pageSize}&page=${totalPages}`);
  }

  const permissions = await getUserPermissions(user.id);
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome
      title="Residence"
      moduleId="residence"
      color={RESIDENCE_ACCENT}
      homeHref="/residence"
      currentPath="/residence/maintenance"
      nav={RESIDENCE_NAV}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Residence"
        title="Maintenance"
        description="Report a housing issue and follow each ticket until staff close it."
        actions={
          <FormDrawer
            inline
            label="Report issue"
            description="Name the issue, say where it is, and describe it with formatted text."
          >
            <CampusToastForm
              action={reportMaintenanceAction}
              className="w-full space-y-4"
              loading="Reporting issue..."
              success={{
                title: 'Issue reported',
                description: 'Housing staff can follow this ticket.',
              }}
              error={{
                title: 'Could not report issue',
                description: 'Please try again in a moment.',
              }}
            >
              <div className="space-y-1">
                <Label htmlFor="maintenance-title">Issue title</Label>
                <Input id="maintenance-title" name="title" required />
              </div>

              <div className="space-y-1">
                <Label htmlFor="maintenance-location">Issue location</Label>
                <Input
                  id="maintenance-location"
                  name="location"
                  required
                  placeholder="Room 101"
                />
              </div>

              <RichTextField
                name="description"
                label="Issue description"
                required
                maxLength={2000}
                placeholder="Describe what is wrong"
              />

              <DialogFormFooter
                className="flex-col-reverse items-stretch sm:flex-row sm:items-center"
                primary={<Button type="submit" className="w-full sm:w-auto">Report issue</Button>}
              />
            </CampusToastForm>
          </FormDrawer>
        }
      />

      <ListToolbar
        action="/residence/maintenance"
        pageSize={pageSize}
        totalCount={totalCount}
        noun="tickets"
      />

      {!tickets?.length ? (
        <EmptyState
          title="No maintenance tickets"
          description="New reports will appear here."
        />
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <ItemCard
              key={ticket.id}
              accent={RESIDENCE_ACCENT}
              eyebrow={ticket.location}
              title={ticket.title}
              meta={<RichTextView value={ticket.description} />}
              aside={
                <CampusDateStamp
                  value={
                    ticket.status === 'closed' && ticket.closed_at
                      ? ticket.closed_at
                      : ticket.created_at
                  }
                  variant="compact"
                  label={
                    ticket.status === 'closed' && ticket.closed_at
                      ? 'Closed'
                      : 'Reported'
                  }
                />
              }
              badge={
                <Badge tone={ticketStatusBadgeTone(ticket.status)}>
                  {ticket.status}
                </Badge>
              }
              actions={
                isStaff ? (
                  <MaintenanceTicketActions
                    ticketId={ticket.id}
                    title={ticket.title}
                    status={ticket.status}
                  />
                ) : null
              }
            />
          ))}
        </div>
      )}

      <ListPagination
        pathname="/residence/maintenance"
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        params={{ pageSize }}
        noun="tickets"
      />
    </ModuleChrome>
  );
}
