import { EmptyState, ListPagination, ListToolbar } from '@campuz360/ui';
import { CommunityPostCard, type CommunityPost } from './CommunityPostCard';

export function CommunityFeed({
  communityId,
  userId,
  canViewPosts,
  membershipStatus,
  canModerate,
  isActiveMember,
  posts,
  page,
  pageSize,
  totalCount,
}: {
  communityId: string;
  userId: string;
  canViewPosts: boolean;
  membershipStatus?: string | null;
  canModerate: boolean;
  isActiveMember: boolean;
  posts: CommunityPost[];
  page: number;
  pageSize: number;
  totalCount: number;
}) {
  if (!canViewPosts) {
    return (
      <EmptyState
        title="Private community"
        description={
          membershipStatus === 'pending'
            ? 'Your join request is pending moderator approval. Once approved, you can view posts and participate.'
            : membershipStatus === 'rejected'
              ? 'Your previous join request was declined. Only active members can view posts.'
              : 'Only active members can view posts and participate in this private community.'
        }
      />
    );
  }

  return (
    <>
      <ListToolbar
        action={`/sphere/communities/${communityId}`}
        pageSize={pageSize}
        totalCount={totalCount}
        noun="posts"
      />
      {!posts.length ? (
        <EmptyState
          title="No posts yet"
          description="Publish the first update for this community."
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <div key={post.id} id={`post-${post.id}`} className="scroll-mt-24">
              <CommunityPostCard
                post={post}
                communityId={communityId}
                canEdit={canModerate || post.author_id === userId}
                canDelete={canModerate || post.author_id === userId}
                canComment={isActiveMember}
              />
            </div>
          ))}
        </div>
      )}
      <ListPagination
        pathname={`/sphere/communities/${communityId}`}
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        params={{ pageSize }}
        noun="posts"
      />
    </>
  );
}
