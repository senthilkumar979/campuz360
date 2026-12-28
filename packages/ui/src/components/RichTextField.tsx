'use client';

import { useId, useRef, useState } from 'react';
import { RichTextToolbar } from './RichTextToolbar';

interface RichTextFieldProps {
  name: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
}

export const RichTextField = ({
  name,
  label,
  required,
  placeholder = 'Write the details',
  maxLength = 5000,
}: RichTextFieldProps) => {
  const labelId = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState('');

  const sync = () => {
    const next = editorRef.current?.innerHTML ?? '';
    setHtml(next === '<br>' ? '' : next);
  };

  const run = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command);
    sync();
  };

  return (
    <div className="space-y-1.5">
      <span id={labelId} className="text-sm font-semibold text-ink">
        {label}
      </span>
      <div className="overflow-hidden rounded-2xl border border-line bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
        <RichTextToolbar label={label} onCommand={run} />
        <div
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelId}
          contentEditable
          data-placeholder={placeholder}
          className="rich-text min-h-32 px-3 py-3 text-sm text-ink outline-none empty:before:text-mut empty:before:content-[attr(data-placeholder)]"
          onInput={sync}
        />
      </div>
      <input type="hidden" name={name} value={html} required={required} />
      <p className="text-xs text-mut">
        {html.replace(/<[^>]+>/g, '').length}/{maxLength}
      </p>
    </div>
  );
};
