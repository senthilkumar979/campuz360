'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input, Label } from '@campuz360/ui';
import { buildDirectoryHref } from '../../lib/directory';

interface DirectorySearchProps {
  initialQuery: string;
  isAdmin: boolean;
}

const DEBOUNCE_MS = 300;

export function DirectorySearch({ initialQuery, isAdmin }: DirectorySearchProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState(initialQuery);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSubmittedRef = useRef(initialQuery.trim());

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
        router.replace(buildDirectoryHref({ q: trimmed, page: 1 }));
      });
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [value, router]);

  function clearTimer() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearTimer();
    const trimmed = value.trim();
    lastSubmittedRef.current = trimmed;
    startTransition(() => {
      router.replace(buildDirectoryHref({ q: trimmed, page: 1 }));
    });
  }

  function handleClear() {
    clearTimer();
    setValue('');
    lastSubmittedRef.current = '';
    startTransition(() => {
      router.replace(buildDirectoryHref({ page: 1 }));
    });
  }

  return (
    <div className="mb-6">
      <form onSubmit={handleSubmit} className="flex flex-wrap gap-2" role="search">
        <Label htmlFor="directory-search" className="sr-only">
          {isAdmin ? 'Search by name or email' : 'Search by name'}
        </Label>
        <Input
          id="directory-search"
          name="q"
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={isAdmin ? 'Search by name or email' : 'Search by name'}
          className="min-w-52 flex-1"
          autoComplete="off"
        />
        {value ? (
          <Button type="button" variant="ghost" onClick={handleClear}>
            Clear
          </Button>
        ) : null}
        <Button type="submit" variant="outline" disabled={isPending}>
          Search
        </Button>
      </form>
      {isPending ? (
        <p className="mt-2 text-xs text-mut" role="status" aria-live="polite">
          Updating results…
        </p>
      ) : null}
    </div>
  );
}
