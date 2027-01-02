import { notFound, redirect } from 'next/navigation';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { shellUrl, NEXUS_LOGIN_PATH } from '@campuz360/auth';
import {
  Badge,
  CampusDateStamp,
  ModuleChrome,
  PageIntro,
  RichTextView,
  listRange,
  listTotalPages,
  parseListQuery,
} from '@campuz360/ui';
import { MembershipStatusBadge } from '@/components/CommunityActions';
import { CommunityFeed } from '@/components/CommunityFeed';
import type { CommunityPost } from '@/components/CommunityPostCard';
import { JoinRequestsPanel, type PendingMembership } from '@/components/JoinRequestsPanel';
import { LeaveCommunityForm } from '@/components/LeaveCommunityForm';
import { LeaveRequestsPanel, type PendingLeaveRequest } from '@/components/LeaveRequestsPanel';
import { NewPostDrawer } from '@/components/NewPostDrawer';
import { ReportsPanel } from '@/components/ReportsPanel';
import { hasModeratorAccess } from '@/lib/action-guards';
import { loadCampusInboxPreview } from '@/lib/inbox-preview';
import { SPHERE_NAV } from '@/lib/nav';
import { loadCommunityReports, type CommunityReport } from '@/lib/sphere-reports';

export default async function CommunityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; pageSize?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect(shellUrl(NEXUS_LOGIN_PATH));
  const { id } = await params;
  const { page, pageSize } = parseListQuery(await searchParams);
  const { from, to } = listRange(page, pageSize);
  const supabase = await createClient();

  const [
    { data: membership, error: membershipError },
    { data: community, error: communityError },
    { data: ownPendingLeave },
    permissions,
  ] = await Promise.all([
    supabase
      .from('sphere_memberships')
      .select('role, status')
      .eq('community_id', id)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase.from('sphere_communities').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('sphere_leave_requests')
      .select('id')
      .eq('community_id', id)
      .eq('user_id', user.id)
      .eq('status', 'pending')
      .maybeSingle(),
    getUserPermissions(user.id),
  ]);
  if (membershipError) throw new Error('Could not load your community membership.');
  if (communityError) throw new Error('Could not load the community.');
  if (!community) notFound();

  const isActiveMember = membership?.status === 'active';
  const canModerate = hasModeratorAccess(membership?.role, membership?.status, permissions);
  const canViewPosts = !community.is_private || isActiveMember;

  let posts: CommunityPost[] = [];
  let totalCount = 0;
  if (canViewPosts) {
    const {
      data: postData,
      count,
      error: postsError,
    } = await supabase
      .from('sphere_posts')
      .select('*, sphere_comments(*), profiles:author_id(display_name)', { count: 'exact' })
      .eq('community_id', id)
      .order('created_at', { ascending: false })
      .range(from, to);
    if (postsError) throw new Error('Could not load community posts.');
    posts = (postData ?? []) as CommunityPost[];
    totalCount = count ?? 0;
    const totalPages = listTotalPages(totalCount, pageSize);
    if (totalCount > 0 && page > totalPages) {
      redirect(`/communities/${id}?pageSize=${pageSize}&page=${totalPages}`);
    }
  }

  let pendingRequests: PendingMembership[] = [];
  let pendingLeaveRequests: PendingLeaveRequest[] = [];
  let reports: CommunityReport[] = [];
  if (canModerate) {
    const [
      { data: pending, error: pendingError },
      { data: leavePending, error: leavePendingError },
      communityReports,
    ] = await Promise.all([
      supabase
        .from('sphere_memberships')
        .select('*, profiles:user_id(display_name)')
        .eq('community_id', id)
        .eq('status', 'pending'),
      supabase
        .from('sphere_leave_requests')
        .select('id, user_id, reason, requested_at, profiles:user_id(display_name)')
        .eq('community_id', id)
        .eq('status', 'pending')
        .order('requested_at', { ascending: true }),
      loadCommunityReports(supabase, id),
    ]);
    if (pendingError) throw new Error('Could not load community join requests.');
    if (leavePendingError) throw new Error('Could not load community leave requests.');
    pendingRequests = (pending ?? []) as PendingMembership[];
    pendingLeaveRequests = (leavePending ?? []) as PendingLeaveRequest[];
    reports = communityReports;
  }
  const inbox = await loadCampusInboxPreview(user.id);

  return (
    <ModuleChrome
      title="Sphere"
      moduleId="sphere"
      color="#0ea5a4"
      homeHref="/sphere"
      currentPath="/sphere"
      nav={SPHERE_NAV}
      permissions={permissions}
      {...inbox}
    >
      <PageIntro
        kicker="Sphere"
        title={community.name}
        description="Read posts, join the conversation, and moderate membership requests."
        actions={
          isActiveMember ? (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <LeaveCommunityForm
                communityId={id}
                communityName={community.name}
                hasPendingLeave={Boolean(ownPendingLeave)}
              />
              <NewPostDrawer communityId={id} />
            </div>
          ) : null
        }
      />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 rounded-[28px] border border-line bg-card p-5">
        <RichTextView value={community.description} className="min-w-0 flex-1 text-mut" />
        <div className="flex flex-wrap items-center gap-2">
          <MembershipStatusBadge status={membership?.status} />
          {community.is_private ? (
            <Badge tone="warn">Private</Badge>
          ) : (
            <Badge tone="success">Public</Badge>
          )}
          {community.created_at ? (
            <CampusDateStamp value={community.created_at} label="Created" />
          ) : null}
        </div>
      </div>
      {canModerate ? (
        <>
          <JoinRequestsPanel communityName={community.name} pendingRequests={pendingRequests} />
          <LeaveRequestsPanel
            communityName={community.name}
            pendingLeaveRequests={pendingLeaveRequests}
          />
          <ReportsPanel communityId={id} reports={reports} />
        </>
      ) : null}
      <CommunityFeed
        communityId={id}
        userId={user.id}
        canViewPosts={canViewPosts}
        membershipStatus={membership?.status}
        canModerate={canModerate}
        isActiveMember={isActiveMember}
        posts={posts}
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
      />
    </ModuleChrome>
  );
}
