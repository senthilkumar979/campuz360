import { Badge, Button, CampusToastForm, Card, DialogFormFooter, FormModal, Input, Select } from '@campuz360/ui';
import {
  allocateAction,
  buildingAnnouncementAction,
  checkInAction,
  checkOutAction,
  setRoomStatusAction,
} from '../app/actions';
import { countActiveAllocations } from '../lib/residence';

interface ProfileOption {
  id: string;
  display_name: string | null;
}

interface AllocationRow {
  id: string;
  checked_out_at: string | null;
}

interface RoomRow {
  id: string;
  room_number: string;
  status: string;
  capacity: number;
  residence_allocations?: AllocationRow[];
}

interface BuildingCardProps {
  building: {
    id: string;
    name: string;
    residence_rooms?: RoomRow[];
  };
  profiles: ProfileOption[];
}

export const BuildingCard = ({ building, profiles }: BuildingCardProps) => (
  <Card className="mb-4 rounded-[28px] shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]" accent="#0284c7">
    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mut">Building</p>
    <h2 className="mb-3 mt-1 text-xl font-extrabold tracking-tight">{building.name}</h2>
    <FormModal label={`Announce in ${building.name}`} title={`Announce in ${building.name}`} className="group mb-4">
      <CampusToastForm
        action={buildingAnnouncementAction}
        className="space-y-3"
        loading="Publishing alert..."
        success={{ title: 'Building alert published' }}
        error={{ title: 'Could not publish alert', description: 'Please try again in a moment.' }}
      >
        <input type="hidden" name="buildingId" value={building.id} />
        <Input name="title" aria-label={`Alert title for ${building.name}`} placeholder="Alert title" required />
        <Input name="content" aria-label={`Alert message for ${building.name}`} placeholder="Message" required />
        <DialogFormFooter primary={<Button type="submit">Publish alert</Button>} />
      </CampusToastForm>
    </FormModal>
    <div className="grid gap-2 md:grid-cols-2">
      {(building.residence_rooms ?? []).map((room) => (
        <div key={room.id} className="rounded-xl border border-line bg-bg/60 p-3">
          <div className="flex items-center justify-between">
            <b>Room {room.room_number}</b>
            <Badge>{room.status}</Badge>
          </div>
          <p className="text-xs text-mut">
            Capacity {room.capacity} · Allocated {countActiveAllocations(room.residence_allocations)}
          </p>
          <FormModal label={`Manage room ${room.room_number}`} title={`Manage room ${room.room_number}`} className="group mt-2">
            <CampusToastForm
              action={setRoomStatusAction}
              className="space-y-3"
              loading="Updating room status..."
              success={{ title: 'Room status updated' }}
              error={{ title: 'Could not update room status', description: 'Please try again in a moment.' }}
            >
              <input type="hidden" name="roomId" value={room.id} />
              <Select name="status" aria-label={`Status for room ${room.room_number}`} defaultValue={room.status}>
                <option value="available">available</option>
                <option value="maintenance">maintenance</option>
                <option value="occupied">occupied</option>
              </Select>
              <DialogFormFooter primary={<Button type="submit" variant="outline">Update status</Button>} />
            </CampusToastForm>
            <CampusToastForm
              action={allocateAction}
              className="mt-4 space-y-3 border-t border-line pt-4"
              loading="Assigning resident..."
              success={{ title: 'Resident assigned' }}
              error={{ title: 'Could not assign resident', description: 'The room may be full or under maintenance.' }}
            >
              <input type="hidden" name="roomId" value={room.id} />
              <Select name="residentId" aria-label={`Resident for room ${room.room_number}`}>
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.display_name}
                  </option>
                ))}
              </Select>
              <DialogFormFooter primary={<Button type="submit">Assign resident</Button>} />
            </CampusToastForm>
          </FormModal>
          {(room.residence_allocations ?? [])
            .filter((allocation) => !allocation.checked_out_at)
            .map((allocation) => (
              <div key={allocation.id} className="mt-2 flex flex-col gap-2 sm:flex-row">
                <CampusToastForm
                  action={checkInAction}
                  loading="Checking in..."
                  success={{ title: 'Checked in', description: 'The resident is marked as checked in.' }}
                  error={{ title: 'Could not check in', description: 'Please try again in a moment.' }}
                >
                  <input type="hidden" name="allocationId" value={allocation.id} />
                  <Button type="submit" size="sm" variant="outline" className="w-full sm:w-auto" aria-label={`Check in room ${room.room_number}`}>
                    Check in
                  </Button>
                </CampusToastForm>
                <CampusToastForm
                  action={checkOutAction}
                  loading="Checking out..."
                  success={{ title: 'Checked out', description: 'The room is available again.' }}
                  error={{ title: 'Could not check out', description: 'Please try again in a moment.' }}
                >
                  <input type="hidden" name="allocationId" value={allocation.id} />
                  <Button type="submit" size="sm" variant="danger" className="w-full sm:w-auto" aria-label={`Check out room ${room.room_number}`}>
                    Check out
                  </Button>
                </CampusToastForm>
              </div>
            ))}
        </div>
      ))}
    </div>
  </Card>
);