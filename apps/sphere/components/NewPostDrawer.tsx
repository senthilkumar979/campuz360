import {
  Button,
  CampusToastForm,
  DialogFormFooter,
  FormDrawer,
  Input,
  Label,
  RichTextField,
} from '@campuz360/ui';
import { createPostAction } from '../app/actions';

export function NewPostDrawer({ communityId }: { communityId: string }) {
  return (
    <FormDrawer
      inline
      label="New post"
      description="Give the post a title, then write the update with formatted text."
    >
      <CampusToastForm
        action={createPostAction}
        className="space-y-4"
        loading="Publishing post..."
        success={{ title: 'Post published', description: 'The community feed is updated.' }}
        error={{
          title: 'Could not publish post',
          description: 'Please try again in a moment.',
        }}
      >
        <input type="hidden" name="communityId" value={communityId} />
        <div className="space-y-1">
          <Label htmlFor="post-title">Post title</Label>
          <Input id="post-title" name="title" required />
        </div>
        <RichTextField
          name="body"
          label="Post content"
          required
          maxLength={5000}
          placeholder="Share an update"
        />
        <DialogFormFooter
          className="flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between"
          primary={
            <Button type="submit" className="w-full sm:w-auto">
              Publish post
            </Button>
          }
        />
      </CampusToastForm>
    </FormDrawer>
  );
}
