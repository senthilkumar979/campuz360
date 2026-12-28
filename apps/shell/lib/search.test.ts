import { describe, expect, it, vi } from 'vitest';
import {
  normalizeSearchQuery,
  sanitizeSearchFilterTerm,
  searchPermittedModules,
  type ShellSearchClient,
} from './search';

function createSearchMock(options: {
  communities?: { id: string; name: string }[];
  events?: { id: string; title: string }[];
}) {
  const ilike = vi.fn().mockResolvedValue({ data: options.communities ?? [] });
  const or = vi.fn().mockResolvedValue({ data: options.events ?? [] });
  const limitForCommunities = { limit: ilike };
  const limitForEvents = { limit: or };
  const from = vi.fn((table: string) => {
    if (table === 'sphere_communities') {
      return { select: () => ({ ilike: () => limitForCommunities }) };
    }
    if (table === 'pulse_events') {
      return { select: () => ({ or: () => limitForEvents }) };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  return {
    client: { from } as unknown as ShellSearchClient,
    from,
    ilike,
    or,
  };
}

describe('search helpers', () => {
  it('normalizes empty and whitespace-only queries', () => {
    expect(normalizeSearchQuery()).toBe('');
    expect(normalizeSearchQuery('   ')).toBe('');
    expect(normalizeSearchQuery('  robotics  ')).toBe('robotics');
  });

  it('sanitizes PostgREST filter delimiters for or() queries', () => {
    expect(sanitizeSearchFilterTerm('AI, (Lab)* 2026')).toBe('AI Lab 2026');
    expect(sanitizeSearchFilterTerm(',()*')).toBe('');
  });

  it('skips all queries when query is empty or whitespace-only', async () => {
    const mock = createSearchMock({});
    const result = await searchPermittedModules(mock.client, '   ', ['sphere.access', 'pulse.access']);
    expect(result).toEqual({
      communities: [],
      events: [],
      canSearchSphere: true,
      canSearchPulse: true,
    });
    expect(mock.from).not.toHaveBeenCalled();
  });

  it('queries only sphere_communities when user has sphere.access only', async () => {
    const mock = createSearchMock({ communities: [{ id: 'c1', name: 'AI Club' }] });
    const result = await searchPermittedModules(mock.client, 'AI', ['sphere.access']);
    expect(result.communities).toEqual([{ id: 'c1', name: 'AI Club' }]);
    expect(result.events).toEqual([]);
    expect(result.canSearchSphere).toBe(true);
    expect(result.canSearchPulse).toBe(false);
    expect(mock.from).toHaveBeenCalledWith('sphere_communities');
    expect(mock.from).not.toHaveBeenCalledWith('pulse_events');
  });

  it('queries only pulse_events when user has pulse.access only', async () => {
    const mock = createSearchMock({ events: [{ id: 'e1', title: 'Hackathon' }] });
    const result = await searchPermittedModules(mock.client, 'Hack', ['pulse.access']);
    expect(result.communities).toEqual([]);
    expect(result.events).toEqual([{ id: 'e1', title: 'Hackathon' }]);
    expect(result.canSearchSphere).toBe(false);
    expect(result.canSearchPulse).toBe(true);
    expect(mock.from).toHaveBeenCalledWith('pulse_events');
    expect(mock.from).not.toHaveBeenCalledWith('sphere_communities');
  });

  it('queries neither table when user lacks both permissions', async () => {
    const mock = createSearchMock({});
    const result = await searchPermittedModules(mock.client, 'AI', ['nexus.access']);
    expect(result).toEqual({
      communities: [],
      events: [],
      canSearchSphere: false,
      canSearchPulse: false,
    });
    expect(mock.from).not.toHaveBeenCalled();
  });
});
