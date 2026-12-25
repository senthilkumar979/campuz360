import { expect } from 'vitest';

export class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`REDIRECT:${url}`);
  }
}

export const TEST_IDS = {
  admin: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  spoofedActor: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  parent: '11111111-1111-4111-8111-111111111111',
  org: '22222222-2222-4222-8222-222222222222',
  user: '33333333-3333-4333-8333-333333333333',
  membership: '44444444-4444-4444-8444-444444444444',
} as const;

export function makeForm(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

export async function expectRedirect(promise: Promise<void>, expectedUrl: string) {
  await expect(promise).rejects.toMatchObject({ url: expectedUrl });
}
