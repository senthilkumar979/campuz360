import { describe, expect, it } from 'vitest';
import { rewriteHandbookHref, rewriteHandbookMarkdownLinks } from './handbook-links';

describe('rewriteHandbookHref', () => {
  it('maps known handbook files to in-app routes', () => {
    expect(rewriteHandbookHref('./architecture.md')).toBe('/handbook/architecture');
    expect(rewriteHandbookHref('architecture.md')).toBe('/handbook/architecture');
    expect(rewriteHandbookHref('./modules/shell.md')).toBe('/handbook/module-shell');
    expect(rewriteHandbookHref('README.md')).toBe('/handbook');
    expect(rewriteHandbookHref('./architecture.md#goals')).toBe('/handbook/architecture#goals');
  });

  it('leaves unknown repo links unchanged', () => {
    expect(rewriteHandbookHref('../README.md')).toBe('../README.md');
    expect(rewriteHandbookHref('../apps/shell/docs/README.md')).toBe('../apps/shell/docs/README.md');
    expect(rewriteHandbookHref('/handbook/architecture')).toBe('/handbook/architecture');
  });
});

describe('rewriteHandbookMarkdownLinks', () => {
  it('rewrites markdown links and leaves images alone', () => {
    const markdown = 'See [Architecture](./architecture.md) and ![logo](./architecture.md).';
    expect(rewriteHandbookMarkdownLinks(markdown)).toBe(
      'See [Architecture](/handbook/architecture) and ![logo](./architecture.md).',
    );
  });
});
