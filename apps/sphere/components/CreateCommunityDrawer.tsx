import {
  Button,
  CampusToastForm,
  DialogFormFooter,
  FormDrawer,
  Input,
  Label,
  RichTextField,
} from '@campuz360/ui';
import { createCommunityAction } from '../app/actions';

export function CreateCommunityDrawer() {
  return (
    <FormDrawer
      inline
      label="Create community"
      description="Describe the group with formatted text, then choose whether it stays private."
    >
      <CampusToastForm
        action={createCommunityAction}
        className="space-y-4"
        loading="Creating community..."
        success={{
          title: 'Community created',
          description: 'You can open it from the directory.',
        }}
        error={{
          title: 'Could not create community',
          description: 'Please try again in a moment.',
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="community-name">Community name</Label>
          <Input id="community-name" name="name" required />
        </div>
        <RichTextField name="description" label="Community description" maxLength={500} />
        <label htmlFor="community-private" className="flex items-center gap-2 text-sm font-semibold">
          <input id="community-private" type="checkbox" name="isPrivate" /> Private community
        </label>
        <DialogFormFooter
          className="flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between"
          primary={
            <Button type="submit" className="w-full sm:w-auto">
              Create community
            </Button>
          }
        />
      </CampusToastForm>
    </FormDrawer>
  );
}
