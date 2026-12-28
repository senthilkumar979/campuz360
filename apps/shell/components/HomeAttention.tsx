import { Card, EmptyState } from '@campuz360/ui';
import type { AttentionItem } from '../lib/dashboard-attention';

export const HomeAttention = ({ items }: { items: AttentionItem[] }) => (
  <section id="attention" className="mb-8">
    <div className="mb-4">
      <h2 className="text-2xl font-extrabold tracking-tight">Needs attention</h2>
      <p className="mt-1 text-sm text-mut">Approvals, inbox items, and open requests that are waiting on you.</p>
    </div>
    {items.length === 0 ? (
      <EmptyState title="You are caught up" description="No approvals, unread notices, or open leave requests right now." />
    ) : (
      <Card className="divide-y divide-line/80 p-0">
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <a href={item.href} className="flex items-center justify-between gap-4 px-5 py-4 text-ink hover:bg-bg/70">
                <span>
                  <span className="block text-sm font-semibold">{item.title}</span>
                  <span className="mt-1 block text-xs text-mut">{item.detail}</span>
                </span>
                <span className="text-xs font-semibold text-primary-dark">Open</span>
              </a>
            </li>
          ))}
        </ul>
      </Card>
    )}
  </section>
);
