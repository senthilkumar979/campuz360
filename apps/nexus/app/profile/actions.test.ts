import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireActiveUser: vi.fn(),
  createClient: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@campuz360/auth/server', () => ({ createClient: mocks.createClient }));
vi.mock('../../lib/access', () => ({ requireActiveUser: mocks.requireActiveUser }));

import { uploadAvatarAction } from './actions';

describe('uploadAvatarAction suspended-user guard (NEX-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects suspended users to /suspended before touching storage or profiles', async () => {
    mocks.requireActiveUser.mockRejectedValue(new Error('NEXT_REDIRECT:/suspended'));
    const fd = new FormData();
    fd.set('avatar', new File([new Uint8Array([1, 2, 3])], 'avatar.webp', { type: 'image/webp' }));

    await expect(uploadAvatarAction(fd)).rejects.toThrow('NEXT_REDIRECT:/suspended');
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
