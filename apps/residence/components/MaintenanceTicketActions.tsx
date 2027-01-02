import { Button, CampusToastForm } from '@campuz360/ui';
import { updateTicketStatusAction } from '@/app/maintenance/actions';

interface MaintenanceTicketActionsProps {
  ticketId: string;
  title: string;
  status: string;
}

export const MaintenanceTicketActions = ({ ticketId, title, status }: MaintenanceTicketActionsProps) => {
  if (status === 'closed') return null;

  return (
    <>
      {status === 'open' ? (
        <CampusToastForm
          action={updateTicketStatusAction}
          loading="Updating ticket..."
          success={{ title: 'Ticket in progress' }}
          error={{ title: 'Could not update ticket', description: 'Please try again in a moment.' }}
        >
          <input type="hidden" name="id" value={ticketId} />
          <input type="hidden" name="status" value="in_progress" />
          <Button type="submit" size="sm" variant="outline" aria-label={`Mark ticket ${title} in progress`}>
            Mark in progress
          </Button>
        </CampusToastForm>
      ) : null}
      <CampusToastForm
        action={updateTicketStatusAction}
        loading="Closing ticket..."
        success={{ title: 'Ticket closed' }}
        error={{ title: 'Could not close ticket', description: 'Please try again in a moment.' }}
      >
        <input type="hidden" name="id" value={ticketId} />
        <input type="hidden" name="status" value="closed" />
        <Button type="submit" size="sm" aria-label={`Close ticket ${title}`}>
          Close ticket
        </Button>
      </CampusToastForm>
    </>
  );
};
