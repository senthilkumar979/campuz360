import { describe, expect, it } from 'vitest';
import {
  SHELL_SIDEBAR_COLLAPSED_KEY,
  readSidebarCollapsed,
  writeSidebarCollapsed,
} from './shell-sidebar';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
};

describe('sidebar collapsed storage', () => {
  it('defaults to expanded when nothing is stored', () => {
    expect(readSidebarCollapsed(null)).toBe(false);
    expect(readSidebarCollapsed(memoryStorage())).toBe(false);
  });

  it('reads and writes the collapsed flag', () => {
    const storage = memoryStorage();
    writeSidebarCollapsed(storage, true);
    expect(storage.getItem(SHELL_SIDEBAR_COLLAPSED_KEY)).toBe('1');
    expect(readSidebarCollapsed(storage)).toBe(true);
    writeSidebarCollapsed(storage, false);
    expect(readSidebarCollapsed(storage)).toBe(false);
  });
});
