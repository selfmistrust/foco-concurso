import { richTextToHtml } from '@/lib/richtext';

export function RichText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div
      className={`rich-text ${className}`}
      dangerouslySetInnerHTML={{ __html: richTextToHtml(text) }}
    />
  );
}
