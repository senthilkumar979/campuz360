import {
  Badge,
  Button,
  CampusDateStamp,
  ConfirmDelete,
  EmptyState,
  ItemCard,
} from '@campuz360/ui';
import { deletePostAction } from '../app/actions';
import type { CommunityReport } from '../lib/sphere-reports';

export function ReportsPanel({
  communityId,
  reports,
}: {
  communityId: string;
  reports: CommunityReport[];
}) {
  return (
    <section className="mb-6 space-y-3" aria-labelledby="community-reports-heading">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="community-reports-heading" className="text-lg font-extrabold">
          Reported posts
        </h2>
        <Badge tone={reports.length > 0 ? 'warn' : 'default'}>{reports.length}</Badge>
      </div>
      {!reports.length ? (
        <EmptyState
          title="No reported posts"
          description="Reports submitted by members in this community will appear here."
        />
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const postTitle = report.sphere_posts?.title ?? 'Reported post';
            const reporterName = report.profiles?.display_name || 'Member';
            return (
              <ItemCard
                key={report.id}
                accent="#0ea5a4"
                eyebrow={`Reported by ${reporterName}`}
                title={postTitle}
                badge={<Badge tone="warn">Reported</Badge>}
                aside={
                  <CampusDateStamp value={report.created_at} variant="compact" label="Reported" />
                }
                actions={
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                    <Button asChild size="sm" variant="outline" className="w-full sm:w-auto">
                      <a href={`#post-${report.post_id}`}>View post</a>
                    </Button>
                    <ConfirmDelete
                      action={deletePostAction}
                      fields={{ postId: report.post_id, communityId }}
                      triggerAriaLabel={`Delete reported post ${postTitle}`}
                      triggerClassName="w-full sm:w-auto"
                      title="Delete reported post"
                      description="This removes the reported post and clears its reports."
                      subject={postTitle}
                      subjectMeta={`Reason: ${report.reason}`}
                      consequence="Comments and reports on this post are removed with it. This cannot be undone."
                      confirmLabel="Delete post"
                    />
                  </div>
                }
              >
                <p className="break-words text-sm text-mut">
                  <span className="font-semibold text-ink">Reason:</span> {report.reason}
                </p>
              </ItemCard>
            );
          })}
        </div>
      )}
    </section>
  );
}
