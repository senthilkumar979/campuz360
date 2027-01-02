import {
  Button,
  CampusDateStamp,
  CampusToastForm,
  ConfirmDelete,
  Input,
  ItemCard,
  RichTextView,
  formatCampusDateTime,
} from '@campuz360/ui';
import { commentAction, deletePostAction, reportPostAction } from '../app/actions';
import { EditPostDrawer } from './EditPostDrawer';

export interface CommunityPost {
  id: string;
  title: string;
  body: string;
  created_at: string;
  author_id: string;
  profiles?: { display_name: string | null } | null;
  sphere_comments?:
    | {
        id: string;
        author_id: string;
        body: string;
        created_at?: string;
        profiles?: { display_name: string | null } | null;
      }[]
    | null;
}

interface CommunityPostCardProps {
  post: CommunityPost;
  communityId: string;
  canEdit: boolean;
  canDelete: boolean;
  canComment: boolean;
}

export const CommunityPostCard = ({
  post,
  communityId,
  canEdit,
  canDelete,
  canComment,
}: CommunityPostCardProps) => (
  <ItemCard
    accent="#0ea5a4"
    eyebrow={post.profiles?.display_name ?? 'Member'}
    title={post.title}
    aside={<CampusDateStamp value={post.created_at} variant="compact" label="Posted" />}
    actions={
      <>
        {canEdit ? (
          <EditPostDrawer
            communityId={communityId}
            postId={post.id}
            title={post.title}
            body={post.body}
          />
        ) : null}
        {canDelete ? (
          <ConfirmDelete
            action={deletePostAction}
            fields={{ postId: post.id, communityId }}
            triggerAriaLabel={`Delete ${post.title}`}
            title="Delete post"
            description="This removes the post from the community feed."
            subject={post.title}
            subjectMeta="Community post"
            consequence="Comments on this post are removed with it. This cannot be undone."
            confirmLabel="Delete post"
          />
        ) : null}
        <CampusToastForm
          action={reportPostAction}
          loading="Sending report..."
          success={{
            title: 'Report received',
            description: 'Moderators will review this post.',
            tone: 'info',
          }}
          error={{ title: 'Could not send report', description: 'Please try again in a moment.' }}
        >
          <input type="hidden" name="postId" value={post.id} />
          <input type="hidden" name="reason" value="spam" />
          <Button type="submit" size="sm" variant="outline" aria-label={`Report ${post.title}`}>
            Report
          </Button>
        </CampusToastForm>
      </>
    }
  >
    <RichTextView value={post.body} />
    <div className="mt-4 space-y-2 border-t border-line pt-3">
      {(post.sphere_comments ?? []).map((comment) => {
        const authorName = comment.profiles?.display_name?.trim() || 'Member';

        return (
          <p key={comment.id} className="min-w-0 text-sm break-words">
            <b>{authorName}</b>: {comment.body}
            {comment.created_at ? (
              <span className="ml-2 text-xs text-mut">
                {formatCampusDateTime(comment.created_at)}
              </span>
            ) : null}
          </p>
        );
      })}
      {canComment ? (
        <CampusToastForm
          action={commentAction}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
          loading="Posting comment..."
          success={{ title: 'Comment posted' }}
          error={{ title: 'Could not add comment', description: 'Please try again in a moment.' }}
        >
          <input type="hidden" name="postId" value={post.id} />
          <input type="hidden" name="communityId" value={communityId} />
          <Input
            name="body"
            aria-label={`Comment on ${post.title}`}
            placeholder="Add a comment"
            required
          />
          <Button
            type="submit"
            size="sm"
            className="w-full sm:w-auto"
            aria-label={`Comment on ${post.title}`}
          >
            Comment
          </Button>
        </CampusToastForm>
      ) : null}
    </div>
  </ItemCard>
);
