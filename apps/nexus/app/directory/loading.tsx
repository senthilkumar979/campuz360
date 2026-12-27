import { Card, ModuleChrome } from '@campuz360/ui';

export default function DirectoryLoading() {
  return (
    <ModuleChrome
      title="Nexus"
      emoji="🔐"
      color="#00b3ee"
      homeHref="/nexus"
      nav={[{ href: '/nexus', label: 'Dashboard' }]}
    >
      <div aria-busy="true" aria-label="Loading user directory">
        <div className="mb-4 h-9 w-56 animate-pulse rounded-xl bg-line/60" />
        <div className="mb-6 flex gap-2">
          <div className="h-10 flex-1 animate-pulse rounded-xl bg-line/60" />
          <div className="h-10 w-24 animate-pulse rounded-xl bg-line/60" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Card key={index}>
              <div className="h-4 w-48 animate-pulse rounded bg-line/60" />
              <div className="mt-2 h-3 w-36 animate-pulse rounded bg-line/40" />
            </Card>
          ))}
        </div>
      </div>
    </ModuleChrome>
  );
}
