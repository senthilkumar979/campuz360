import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { CommunityPost } from './CommunityPostCard';

vi.stubGlobal('React', React);

vi.mock('../app/actions', () => ({
  commentAction: vi.fn(),
  deletePostAction: vi.fn(),
  reportPostAction: vi.fn(),
}));

vi.mock('./EditPostDrawer', () => ({ EditPostDrawer: () => null }));

import { CommunityPostCard } from './CommunityPostCard';

const renderCard = (post: CommunityPost) =>
  renderToStaticMarkup(
    React.createElement(CommunityPostCard, {
      post,
      communityId: 'community-id',
      canEdit: false,
      canDelete: false,
      canComment: false,
    }),
  );

const makePost = (
  sphere_comments: NonNullable<CommunityPost['sphere_comments']>,
): CommunityPost => ({
  id: 'post-id',
  title: 'Community post',
  body: 'Post body',
  created_at: '2027-01-01T00:00:00Z',
  author_id: 'post-author-id',
  sphere_comments,
});

describe('CommunityPostCard comment authors', () => {
  it('shows the profile display name and allows comment content to wrap', () => {
    const markup = renderCard(
      makePost([
        {
          id: 'comment-id',
          author_id: 'author-uuid-fragment',
          body: 'Comment body',
          profiles: { display_name: '  Alex Rivera  ' },
        },
      ]),
    );

    expect(markup).toContain('<b>Alex Rivera</b>: Comment body');
    expect(markup).not.toContain('author-uuid-fragment');
    expect(markup).toContain('break-words');
  });

  it('uses the generic label when the profile or display name is missing', () => {
    const markup = renderCard(
      makePost([
        { id: 'missing-profile', author_id: 'missing-author', body: 'No profile', profiles: null },
        {
          id: 'blank-display-name',
          author_id: 'blank-author',
          body: 'Blank display name',
          profiles: { display_name: '  ' },
        },
      ]),
    );

    expect(markup).toContain('<b>Member</b>: No profile');
    expect(markup).toContain('<b>Member</b>: Blank display name');
  });
});
