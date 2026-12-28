'use client';

import * as React from 'react';
import { cn } from '../lib/cn';

export interface SearchProps {
  id?: string;
  name?: string;
  label: string;
  placeholder?: string;
  defaultValue?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  action?: string;
  className?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  disabled?: boolean;
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  autoComplete?: string;
}

const SearchIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="9" cy="9" r="5.5" />
    <path d="M13.5 13.5 17 17" strokeLinecap="round" />
  </svg>
);

const hasQuery = (value?: string, defaultValue?: string) => Boolean((value ?? defaultValue)?.trim());

export const Search = ({
  id,
  name = 'q',
  label,
  placeholder,
  defaultValue,
  value,
  onChange,
  action,
  className,
  children,
  actions,
  disabled = false,
  onSubmit,
  autoComplete = 'off',
}: SearchProps) => {
  const inputId = id ?? `search-${name}`;
  const inputRef = React.useRef<HTMLInputElement>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const shouldFocusRef = React.useRef(false);
  const [expanded, setExpanded] = React.useState(() => hasQuery(value, defaultValue));

  React.useEffect(() => {
    if (hasQuery(value, defaultValue)) setExpanded(true);
  }, [value, defaultValue]);

  React.useEffect(() => {
    if (value !== undefined || !inputRef.current) return;
    inputRef.current.value = defaultValue ?? '';
  }, [defaultValue, value]);

  React.useEffect(() => {
    if (!expanded || !shouldFocusRef.current) return;
    inputRef.current?.focus();
    shouldFocusRef.current = false;
  }, [expanded]);

  React.useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (event: PointerEvent) => {
      if (formRef.current?.contains(event.target as Node)) return;
      if (inputRef.current?.value.trim()) return;
      setExpanded(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [expanded]);

  const expand = () => {
    shouldFocusRef.current = true;
    setExpanded(true);
  };

  const handleIconClick = () => {
    if (disabled) return;
    if (!expanded) {
      expand();
      return;
    }
    if (!inputRef.current?.value.trim()) {
      setExpanded(false);
      return;
    }
    formRef.current?.requestSubmit();
  };

  return (
    <form
      ref={formRef}
      action={action}
      method="get"
      role="search"
      onSubmit={onSubmit}
      className={cn('flex min-w-0 items-center gap-2', expanded ? 'w-full flex-1' : 'w-auto', className)}
    >
      {children}
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div
        className={cn(
          'flex h-10 items-center overflow-hidden rounded-xl border border-line/80 bg-white transition-[width,border-color,box-shadow] duration-300 ease-out focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
          expanded ? 'w-full min-w-52' : 'w-10',
        )}
      >
        <button
          type="button"
          aria-label={label}
          aria-expanded={expanded}
          aria-controls={inputId}
          disabled={disabled}
          onClick={handleIconClick}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-mut transition hover:text-primary disabled:opacity-50"
        >
          <SearchIcon />
        </button>
        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="search"
          tabIndex={expanded ? 0 : -1}
          {...(value !== undefined ? { value, onChange } : { defaultValue })}
          placeholder={placeholder ?? label}
          autoComplete={autoComplete}
          className={cn(
            'h-full min-w-0 bg-transparent text-sm text-ink placeholder:text-mut outline-none transition-[opacity,padding] duration-300',
            expanded ? 'flex-1 pr-3 opacity-100' : 'w-0 px-0 opacity-0',
          )}
        />
      </div>
      {expanded ? actions : null}
    </form>
  );
};
