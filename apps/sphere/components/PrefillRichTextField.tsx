'use client';

import { useEffect, useRef } from 'react';
import { RichTextField, looksLikeHtml, sanitizeRichText } from '@campuz360/ui';

interface PrefillRichTextFieldProps {
  name: string;
  label: string;
  defaultValue: string;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
}

export const PrefillRichTextField = ({
  name,
  label,
  defaultValue,
  required,
  placeholder,
  maxLength,
}: PrefillRichTextFieldProps) => {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const editor = wrapRef.current?.querySelector<HTMLElement>('[contenteditable="true"]');
    if (!editor) return;
    const html = sanitizeRichText(defaultValue);
    editor.innerHTML = looksLikeHtml(html) ? html : html.replace(/\n/g, '<br>');
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }, [defaultValue]);

  return (
    <div ref={wrapRef}>
      <RichTextField name={name} label={label} required={required} placeholder={placeholder} maxLength={maxLength} />
    </div>
  );
};
