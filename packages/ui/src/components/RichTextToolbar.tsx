'use client';

import { useEffect, useState, type ReactNode } from 'react';

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const TOOLS = [
  {
    command: 'bold',
    label: 'Bold',
    icon: (
      <Icon>
        <path d="M7 5h6.2a3.4 3.4 0 0 1 0 6.8H7V5Z" />
        <path d="M7 11.8h7a3.6 3.6 0 0 1 0 7.2H7v-7.2Z" />
      </Icon>
    ),
  },
  {
    command: 'italic',
    label: 'Italic',
    icon: (
      <Icon>
        <path d="M10 5h8" />
        <path d="M6 19h8" />
        <path d="M14.5 5 9.5 19" />
      </Icon>
    ),
  },
  {
    command: 'underline',
    label: 'Underline',
    icon: (
      <Icon>
        <path d="M7 5v6.2a5 5 0 0 0 10 0V5" />
        <path d="M6 19.5h12" />
      </Icon>
    ),
  },
  {
    command: 'insertUnorderedList',
    label: 'Bulleted list',
    icon: (
      <Icon>
        <path d="M9 7h11" />
        <path d="M9 12h11" />
        <path d="M9 17h11" />
        <circle cx="5" cy="7" r="1.15" fill="currentColor" stroke="none" />
        <circle cx="5" cy="12" r="1.15" fill="currentColor" stroke="none" />
        <circle cx="5" cy="17" r="1.15" fill="currentColor" stroke="none" />
      </Icon>
    ),
  },
  {
    command: 'insertOrderedList',
    label: 'Numbered list',
    icon: (
      <Icon>
        <path d="M10 7h10" />
        <path d="M10 12h10" />
        <path d="M10 17h10" />
        <path d="M4.2 5.4h1.3v3.4" />
        <path d="M4 12.1c.3-.7 1.7-.7 1.9.1.2.7-.7 1.1-1.5 1.7H6" />
        <path d="M4.1 16.2h1.8l-1.2 1.2 1.3.8H4.1" />
      </Icon>
    ),
  },
] as const;

interface RichTextToolbarProps {
  label: string;
  onCommand: (command: string) => void;
}

export const RichTextToolbar = ({ label, onCommand }: RichTextToolbarProps) => {
  const [active, setActive] = useState<Record<string, boolean>>({});

  const refresh = () => {
    setActive(
      Object.fromEntries(TOOLS.map((tool) => [tool.command, document.queryCommandState(tool.command)])),
    );
  };

  useEffect(() => {
    document.addEventListener('selectionchange', refresh);
    return () => document.removeEventListener('selectionchange', refresh);
  }, []);

  return (
    <div
      className="flex flex-wrap items-center gap-1 border-b border-line bg-[linear-gradient(180deg,#ffffff_0%,#f4fafd_100%)] px-2.5 py-2"
      role="toolbar"
      aria-label={`${label} formatting`}
    >
      <div className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-white p-0.5 shadow-sm">
        {TOOLS.map((tool) => (
          <button
            key={tool.command}
            type="button"
            aria-label={`${tool.label} ${label}`}
            aria-pressed={Boolean(active[tool.command])}
            title={tool.label}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition ${
              active[tool.command] ? 'bg-primary text-white' : 'text-ink hover:bg-bg'
            }`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onCommand(tool.command);
              refresh();
            }}
          >
            {tool.icon}
          </button>
        ))}
      </div>
    </div>
  );
};
