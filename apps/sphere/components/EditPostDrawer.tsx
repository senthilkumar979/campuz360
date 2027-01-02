'use client';

import { useEffect, useId, useState } from 'react';
import { MODULES } from '@campuz360/contracts';
import { Button, CampusToastForm, Input, Label } from '@campuz360/ui';
import { updatePostAction } from '../app/actions';
import { PrefillRichTextField } from './PrefillRichTextField';

const SPHERE_ACCENT = MODULES.find((module) => module.id === 'sphere')!.color;

interface EditPostDrawerProps {
  communityId: string;
  postId: string;
  title: string;
  body: string;
}

export const EditPostDrawer = ({ communityId, postId, title, body }: EditPostDrawerProps) => {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <Button type="button" size="sm" variant="outline" aria-label={`Edit ${title}`} onClick={() => setOpen(true)}>
        Edit
      </Button>
      {open ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close edit post"
            className="absolute inset-0 bg-ink/45"
            onClick={() => setOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="absolute inset-y-0 right-0 flex w-[min(100vw,34rem)] flex-col border-l border-line bg-card shadow-2xl"
          >
            <header className="relative shrink-0 overflow-hidden border-b border-white/10 bg-ink px-6 py-5">
              <div className="relative mb-3 h-1 w-12 rounded-full" style={{ backgroundColor: SPHERE_ACCENT }} />
              <div className="relative flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 id={titleId} className="text-xl font-extrabold tracking-tight text-white">
                    Edit post
                  </h2>
                  <p className="mt-1 text-sm text-white/70">Update the title and formatted post content.</p>
                </div>
                <button
                  type="button"
                  aria-label="Close Edit post"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
                  onClick={() => setOpen(false)}
                >
                  ×
                </button>
              </div>
            </header>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <CampusToastForm
                action={updatePostAction}
                className="space-y-4"
                loading="Saving post..."
                success={{ title: 'Post updated', description: 'The community feed is updated.' }}
                error={{ title: 'Could not save post', description: 'Please try again in a moment.' }}
                onSuccess={() => setOpen(false)}
              >
                <input type="hidden" name="postId" value={postId} />
                <input type="hidden" name="communityId" value={communityId} />
                <div className="space-y-1">
                  <Label htmlFor={`edit-post-title-${postId}`}>Post title</Label>
                  <Input id={`edit-post-title-${postId}`} name="title" defaultValue={title} required />
                </div>
                <PrefillRichTextField
                  name="body"
                  label="Post content"
                  defaultValue={body}
                  required
                  maxLength={5000}
                  placeholder="Share an update"
                />
                <div className="-mx-6 -mb-5 mt-6 flex flex-col-reverse items-stretch gap-2 border-t border-line bg-bg/50 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" className="w-full sm:w-auto">Save post</Button>
                </div>
              </CampusToastForm>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
};
