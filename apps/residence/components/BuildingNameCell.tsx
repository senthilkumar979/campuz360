import { CampusModuleIcon } from '@campuz360/ui';

interface BuildingNameCellProps {
  name: string;
  rooms: number;
  occupied: number;
}

export const BuildingNameCell = ({ name, rooms, occupied }: BuildingNameCellProps) => (
  <div className="flex min-w-56 max-w-md items-start gap-3">
    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
      <CampusModuleIcon name="residence" className="h-4 w-4" />
    </span>
    <div className="min-w-0">
      <p className="font-semibold text-ink">{name}</p>
      <p className="mt-1 text-sm leading-relaxed text-mut">
        {occupied} of {rooms} {rooms === 1 ? 'room' : 'rooms'} occupied
      </p>
    </div>
  </div>
);
