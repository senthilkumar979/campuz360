interface DirectoryNameCellProps {
  name: string;
}

export const DirectoryNameCell = ({ name }: DirectoryNameCellProps) => (
  <div className="flex min-w-48 items-center gap-3">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-semibold text-primary-dark">
      {directoryInitials(name)}
    </span>
    <p className="font-semibold text-ink">{name}</p>
  </div>
);

function directoryInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const second = parts[1];
  if (!first) return '?';
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ''}${second[0] ?? ''}`.toUpperCase();
}
