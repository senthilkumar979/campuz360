'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button, hideCampusPageLoader, Search, showCampusPageLoader } from '@campuz360/ui';
import {
  buildDirectoryHref,
  type DirectorySort,
  type DirectorySortDir,
  type DirectoryStatus,
} from '../../lib/directory';

interface DirectorySearchProps {
  initialQuery: string;
  isAdmin: boolean;
  status: DirectoryStatus;
  sort: DirectorySort;
  dir: DirectorySortDir;
}

const DEBOUNCE_MS = 300;

export function DirectorySearch({ initialQuery, isAdmin, status, sort, dir }: DirectorySearchProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState(initialQuery);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSubmittedRef = useRef(initialQuery.trim());
  const label = isAdmin ? 'Search by name or email' : 'Search by name';

  useEffect(() => {
    if (!isPending) return;
    showCampusPageLoader();
    return () => hideCampusPageLoader();
  }, [isPending]);

  useEffect(() => {
    const normalized = initialQuery.trim();
    if (normalized === lastSubmittedRef.current) return;
    lastSubmittedRef.current = normalized;
    setValue(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed === lastSubmittedRef.current) return;

    timerRef.current = setTimeout(() => {
      lastSubmittedRef.current = trimmed;
      startTransition(() => {
        router.replace(buildDirectoryHref({ q: trimmed, status, sort, dir }));
      });
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [value, router, status, sort, dir]);

  function clearTimer() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearTimer();
    const trimmed = value.trim();
    lastSubmittedRef.current = trimmed;
    startTransition(() => {
      router.replace(buildDirectoryHref({ q: trimmed, status, sort, dir }));
    });
  }

  function handleClear() {
    clearTimer();
    setValue('');
    lastSubmittedRef.current = '';
    startTransition(() => {
      router.replace(buildDirectoryHref({ status, sort, dir }));
    });
  }

  return (
    <div className="min-w-0 flex-1">
      <Search
        id="directory-search"
        label={label}
        placeholder={label}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onSubmit={handleSubmit}
        disabled={isPending}
        actions={
          value ? (
            <Button type="button" variant="ghost" onClick={handleClear}>
              Clear
            </Button>
          ) : null
        }
      />
    </div>
  );
}
