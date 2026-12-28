import { shellUrl } from '@campuz360/auth';

export function AuthFooterLinks({
  primaryHref,
  primaryLabel,
}: {
  primaryHref?: string;
  primaryLabel?: string;
}) {
  return (
    <p className="text-center text-sm text-mut">
      {primaryHref && primaryLabel ? (
        <>
          <a href={primaryHref} className="font-semibold text-blue">
            {primaryLabel}
          </a>
          <span aria-hidden="true"> · </span>
        </>
      ) : null}
      {/* Plain <a> to Shell origin — Next Link would stay under /nexus basePath */}
      <a href={shellUrl('/')} className="font-semibold text-blue">
        Back to Shell
      </a>
    </p>
  );
}
