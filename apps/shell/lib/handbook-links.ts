import { HANDBOOK_DOCS } from './handbook-docs';

const FILE_TO_HREF = new Map(
  HANDBOOK_DOCS.map((doc) => [doc.file, doc.slug === 'index' ? '/handbook' : `/handbook/${doc.slug}`]),
);

function normalizeHandbookFile(href: string) {
  const withoutHash = href.split('#')[0] ?? href;
  const withoutQuery = withoutHash.split('?')[0] ?? withoutHash;
  return withoutQuery.replace(/^\.\//, '');
}

export function rewriteHandbookHref(href: string) {
  if (!href || href.startsWith('#') || href.startsWith('http://') || href.startsWith('https://')) {
    return href;
  }
  if (href.startsWith('mailto:') || href.startsWith('/handbook')) return href;

  const hashIndex = href.indexOf('#');
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : '';
  const file = normalizeHandbookFile(href);
  const mapped = FILE_TO_HREF.get(file);
  return mapped ? `${mapped}${hash}` : href;
}

export function rewriteHandbookMarkdownLinks(markdown: string) {
  return markdown.replace(/(!?\[[^\]]*]\()([^)\s]+)(\))/g, (full, start, href, end) => {
    if (start.startsWith('!')) return full;
    return `${start}${rewriteHandbookHref(href)}${end}`;
  });
}
