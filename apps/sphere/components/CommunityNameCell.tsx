import Link from 'next/link';
import { CampusModuleIcon, richTextToPlain } from '@campuz360/ui';

interface CommunityNameCellProps {
  id: string;
  name: string;
  description: string | null;
}

export const CommunityNameCell = ({ id, name, description }: CommunityNameCellProps) => {
  const excerpt = richTextToPlain(description ?? '').trim();

  return (
    <div className="flex min-w-56 max-w-md items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
        <CampusModuleIcon name="sphere" className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-ink">
          <Link href={`/communities/${id}`} className="hover:text-primary-dark">
            {name}
          </Link>
        </p>
        {excerpt ? <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-mut">{excerpt}</p> : null}
      </div>
    </div>
  );
};
