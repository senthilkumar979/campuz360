import { describe, expect, it, vi } from 'vitest';
import { fetchRegisteredCounts } from './event-counts';

describe('fetchRegisteredCounts', () => {
  it('returns an empty map without calling RPC for empty eventIds', async () => {
    const rpc = vi.fn();
    const result = await fetchRegisteredCounts({ rpc }, []);
    expect(result).toEqual({ ok: true, counts: new Map() });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('maps numeric and bigint-string counts returned by pulse_registered_counts', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        { event_id: 'event-1', registered_count: 3 },
        { event_id: 'event-2', registered_count: '5' },
        { event_id: 'event-3', registered_count: null },
      ],
      error: null,
    });

    const result = await fetchRegisteredCounts({ rpc }, ['event-1', 'event-2', 'event-3']);

    expect(rpc).toHaveBeenCalledWith('pulse_registered_counts', {
      p_event_ids: ['event-1', 'event-2', 'event-3'],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.counts.get('event-1')).toBe(3);
      expect(result.counts.get('event-2')).toBe(5);
      expect(result.counts.get('event-3')).toBe(0);
    }
  });

  it('returns error result when RPC fails', async () => {
    const error = { code: '42501', message: 'denied' };
    const rpc = vi.fn().mockResolvedValue({ data: null, error });

    const result = await fetchRegisteredCounts({ rpc }, ['event-1']);

    expect(result).toEqual({ ok: false, error });
  });
});
