import { promises as fs } from 'node:fs';
import path from 'node:path';
import { HANDBOOK_DOCS, type HandbookDoc } from './handbook-docs';
import { rewriteHandbookMarkdownLinks } from './handbook-links';

export type { HandbookDoc };
export { HANDBOOK_DOCS };

function docsCandidates() {
  const cwd = process.cwd();
  return [
    path.join(cwd, 'content', 'handbook'),
    path.join(cwd, 'docs'),
    path.join(cwd, '..', '..', 'docs'),
    path.join(cwd, '..', 'docs'),
  ];
}

export async function resolveDocsDir() {
  for (const dir of docsCandidates()) {
    try {
      await fs.access(path.join(dir, 'README.md'));
      return dir;
    } catch {
      // try next
    }
  }
  throw new Error('Could not find docs/ or content/handbook. Keep docs next to the monorepo root.');
}

export function getHandbookDoc(slug: string) {
  return HANDBOOK_DOCS.find((doc) => doc.slug === slug) ?? null;
}

export async function readHandbookMarkdown(slug: string) {
  const doc = getHandbookDoc(slug);
  if (!doc) return null;
  const dir = await resolveDocsDir();
  const fullPath = path.join(dir, doc.file);
  const markdown = rewriteHandbookMarkdownLinks(await fs.readFile(fullPath, 'utf8'));
  return { doc, markdown, fullPath };
}
