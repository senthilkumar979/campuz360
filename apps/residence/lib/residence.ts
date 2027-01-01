import { maintenanceRequestSchema } from '@campuz360/contracts';

export const ALLOWED_ROOM_STATUSES = ['available', 'maintenance', 'occupied'] as const;
export type RoomStatus = (typeof ALLOWED_ROOM_STATUSES)[number];

export interface AllocationLike {
  checked_out_at?: string | null;
}

export interface RoomAvailabilityInput {
  status: string;
  capacity?: number | null;
  residence_allocations?: AllocationLike[] | null;
}

export function isRoomStatus(value: string): value is RoomStatus {
  return (ALLOWED_ROOM_STATUSES as readonly string[]).includes(value);
}

export function countActiveAllocations(allocations?: AllocationLike[] | null): number {
  if (!allocations) return 0;
  return allocations.filter((allocation) => !allocation.checked_out_at).length;
}

export function checkRoomAvailability(
  room: RoomAvailabilityInput | null,
): { ok: true } | { ok: false; title: string; description?: string } {
  if (!room) return { ok: false, title: 'Room not found' };
  if (room.status === 'maintenance') {
    return { ok: false, title: 'Room unavailable', description: 'This room is under maintenance.' };
  }
  const occupied = countActiveAllocations(room.residence_allocations);
  if (occupied >= (room.capacity ?? 0)) {
    return { ok: false, title: 'Room full', description: 'This room has no remaining capacity.' };
  }
  return { ok: true };
}

export function validateBuildingInput(
  formData: FormData,
): { ok: true; name: string; rooms: number } | { ok: false; error: string } {
  const name = String(formData.get('name') ?? '').trim();
  if (!name) return { ok: false, error: 'Enter a building name.' };
  const rawRooms = String(formData.get('rooms') ?? '').trim();
  const rooms = rawRooms === '' ? 0 : Number(rawRooms);
  if (!Number.isInteger(rooms) || rooms < 0 || rooms > 500) {
    return { ok: false, error: 'Enter a whole number of rooms between 0 and 500.' };
  }
  return { ok: true, name, rooms };
}

export function validateMaintenanceInput(
  formData: FormData,
  sanitize: (value: string) => string,
  toPlain: (value: string) => string,
):
  | { ok: true; data: { title: string; description: string; location: string } }
  | { ok: false; error: string } {
  const title = String(formData.get('title') ?? '').trim();
  const location = String(formData.get('location') ?? '').trim();
  const description = sanitize(String(formData.get('description') ?? ''));
  if (toPlain(description).trim().length < 3) {
    return { ok: false, error: 'Describe the issue in at least 3 characters.' };
  }
  const parsed = maintenanceRequestSchema.safeParse({ title, description, location });
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    if (field === 'title') return { ok: false, error: 'Enter an issue title (3–120 characters).' };
    if (field === 'location') {
      return { ok: false, error: 'Enter an issue location (up to 120 characters).' };
    }
    if (field === 'description') {
      return { ok: false, error: 'Issue description must be between 3 and 2000 characters.' };
    }
    return { ok: false, error: 'Add a title, location, and description.' };
  }
  return { ok: true, data: parsed.data };
}

export function validateRoomChangeReason(
  formData: FormData,
): { ok: true; reason: string } | { ok: false; error: string } {
  const reason = String(formData.get('reason') ?? '').trim();
  if (!reason) return { ok: false, error: 'Add a reason for the room change.' };
  if (reason.length > 1000) {
    return { ok: false, error: 'Keep the room change reason under 1000 characters.' };
  }
  return { ok: true, reason };
}

export function validateAnnouncementInput(
  formData: FormData,
):
  | { ok: true; buildingId: string; title: string; content: string }
  | { ok: false; error: string } {
  const buildingId = String(formData.get('buildingId') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const content = String(formData.get('content') ?? '').trim();
  if (!buildingId || !title || !content) {
    return { ok: false, error: 'Select a building and add a title and message.' };
  }
  return { ok: true, buildingId, title, content };
}
