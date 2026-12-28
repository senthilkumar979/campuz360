import { CampusModuleIcon } from '@campuz360/ui';

interface AlertTitleCellProps {
  title: string;
  content: string | null;
}

export const AlertTitleCell = ({ title, content }: AlertTitleCellProps) => {
  const excerpt = content?.trim() ?? '';

  return (
    <div className="flex min-w-56 max-w-md items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
        <CampusModuleIcon name="residence" className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-ink">{title}</p>
        {excerpt ? <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-mut">{excerpt}</p> : null}
      </div>
    </div>
  );
};
