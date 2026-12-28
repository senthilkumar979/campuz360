import { CampusModuleIcon, type CampusModuleId } from '@campuz360/ui';

interface ModuleNameCellProps {
  id: CampusModuleId;
  name: string;
  path: string;
  description: string;
}

export const ModuleNameCell = ({ id, name, path, description }: ModuleNameCellProps) => (
  <div className="flex min-w-56 max-w-md items-start gap-3">
    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
      <CampusModuleIcon name={id} className="h-4 w-4" />
    </span>
    <div className="min-w-0">
      <p className="font-semibold text-ink">
        <a href={path} className="hover:text-primary-dark">
          {name}
        </a>
      </p>
      {description ? <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-mut">{description}</p> : null}
    </div>
  </div>
);
