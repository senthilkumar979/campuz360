import { looksLikeHtml, sanitizeRichText } from '../lib/rich-text';

interface RichTextViewProps {
  value?: string | null;
  className?: string;
}

export const RichTextView = ({ value, className }: RichTextViewProps) => {
  if (!value) return null;
  if (!looksLikeHtml(value)) return <p className={className}>{value}</p>;
  return (
    <div
      className={`rich-text ${className ?? ''}`}
      dangerouslySetInnerHTML={{ __html: sanitizeRichText(value) }}
    />
  );
};
