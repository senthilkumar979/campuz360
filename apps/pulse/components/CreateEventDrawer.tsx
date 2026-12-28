import { Button, CampusToastForm, DialogFormFooter, FormDrawer, Input, Label, RichTextField } from '@campuz360/ui';
import { createEventAction } from '../app/actions';

export const CreateEventDrawer = () => (
  <FormDrawer inline label="Create event" description="Add the schedule, capacity, and a formatted description.">
    <CampusToastForm
      action={createEventAction}
      className="grid gap-3 md:grid-cols-2"
      loading="Creating event..."
      success={{ title: 'Event created', description: 'The event is on the campus calendar.' }}
      error={{ title: 'Could not create event', description: 'Please try again in a moment.' }}
    >
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="event-title">Event title</Label>
        <Input id="event-title" name="title" required />
      </div>
      <div className="md:col-span-2">
        <RichTextField name="description" label="Event description" required maxLength={5000} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="event-location">Event location</Label>
        <Input id="event-location" name="location" required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="event-capacity">Event capacity</Label>
        <Input id="event-capacity" name="capacity" type="number" defaultValue={50} required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="event-starts">Event starts (IST)</Label>
        <Input id="event-starts" name="startsAt" type="datetime-local" required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="event-ends">Event ends (IST)</Label>
        <Input id="event-ends" name="endsAt" type="datetime-local" required />
      </div>
      <DialogFormFooter className="md:col-span-2" primary={<Button type="submit">Create event</Button>} />
    </CampusToastForm>
  </FormDrawer>
);
