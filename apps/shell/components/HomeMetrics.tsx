import { Card } from '@campuz360/ui';

export interface HomeMetric {
  label: string;
  value: number;
  hint: string;
  href: string;
  accent: string;
}

export const HomeMetrics = ({ metrics }: { metrics: HomeMetric[] }) => {
  if (metrics.length === 0) return null;
  return (
    <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <a key={metric.label} href={metric.href} className="block text-ink">
          <Card accent={metric.accent} className="h-full transition hover:shadow-md">
            <p className="text-sm text-mut">{metric.label}</p>
            <b className="mt-2 block text-3xl font-extrabold tracking-tight">{metric.value}</b>
            <p className="mt-2 text-sm text-mut">{metric.hint}</p>
          </Card>
        </a>
      ))}
    </div>
  );
};
