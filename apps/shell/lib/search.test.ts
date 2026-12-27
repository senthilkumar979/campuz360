import { describe, expect, it, vi } from 'vitest';
import {
  isUserProfileActive,
  normalizeSearchQuery,
  sanitizeSearchFilterTerm,
  searchPermittedModules,
  type ShellSearchClient,
} from './search';

function createSearchMock(options: {
  profile?: { is_active: boolean } | null;
  profileError?: unknown;
  communities?: { id: string; name: string }[];
  events?: { id: string; title: string }[];
}) {
  const maybeSingle = vi.fn().mockResolvedValue({
    data: options.profile ?? null,
    error: options.profileError ?? null,
  });
  const ilike = vi.fn().mockResolvedValue({ data: options.communities ?? [] });
  const or = vi.fn().mockResolvedValue({ data: options.events ?? [] });
  const limitForCommunities = { limit: ilike };
  const limitForEvents = { limit: or };
  const from = vi.fn((table: string) => {
    if (table === 'profiles') {
      return { select: () => ({ eq: () => ({ maybeSingle }) }) };
    }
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
    maybeSingle,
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

  it('fails closed for suspended, missing, or errored profiles', async () => {
    const active = createSearchMock({ profile: { is_active: true } });
    expect(await isUserProfileActive(active.client, 'u1')).toBe(true);

    const suspended = createSearchMock({ profile: { is_active: false } });
    expect(await isUserProfileActive(suspended.client, 'u1')).toBe(false);

    const missing = createSearchMock({ profile: null });
    expect(await isUserProfileActive(missing.client, 'u1')).toBe(false);

    const errored = createSearchMock({ profile: { is_active: true }, profileError: new Error('db') });
    expect(await isUserProfileActive(errored.client, 'u1')).toBe(false);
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
