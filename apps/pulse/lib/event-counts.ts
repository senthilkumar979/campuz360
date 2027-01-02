type RegisteredCountRow = {
  event_id: string;
  registered_count: number | string | null;
};

type RegisteredCountClient = {
  rpc: (
    fn: 'pulse_registered_counts',
    args: { p_event_ids: string[] },
  ) => PromiseLike<{ data: RegisteredCountRow[] | null; error: unknown }>;
};

export async function fetchRegisteredCounts(
  supabase: RegisteredCountClient,
  eventIds: readonly string[],
): Promise<{ ok: true; counts: Map<string, number> } | { ok: false; error: unknown }> {
  const counts = new Map<string, number>();
  if (eventIds.length === 0) return { ok: true, counts };

  const { data, error } = await supabase.rpc('pulse_registered_counts', {
    p_event_ids: [...eventIds],
  });
  if (error) return { ok: false, error };

  for (const row of data ?? []) {
    counts.set(row.event_id, Number(row.registered_count ?? 0));
  }
  return { ok: true, counts };
}
