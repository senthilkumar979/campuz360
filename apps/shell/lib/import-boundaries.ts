import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  collectSourceFiles,
  extractImportSpecifiers,
  loadWorkspaceExports,
  type ExportMap,
} from './import-boundary-extract';

export { extractImportSpecifiers, loadWorkspaceExports, type ExportMap };

export interface ImportBoundaryException {
  file: string;
  specifier: string;
  reason: string;
}

export interface BoundaryViolation {
  file: string;
  line: number;
  specifier: string;
  message: string;
  suggestion: string;
}

/** Explicit, justified exceptions for approved boundary imports (keep empty when possible). */
export const IMPORT_BOUNDARY_EXCEPTIONS: readonly ImportBoundaryException[] = [];

const normalize = (p: string) => p.replaceAll('\\', '/');

function formatPublicEntries(pkgName: string, entries: ReadonlySet<string>): string {
  return [...entries].map((key) => (key === '.' ? pkgName : `${pkgName}/${key.slice(2)}`)).join(', ');
}

export function formatBoundaryViolation(v: BoundaryViolation): string {
  return `${v.file}:${v.line} — "${v.specifier}": ${v.message} ${v.suggestion}`;
}

function suggestForEscape(repoRoot: string, resolved: string, exportMap: ExportMap): string {
  const rel = normalize(path.relative(repoRoot, resolved));
  const pkgMatch = /^packages\/([^/]+)(?:\/|$)/.exec(rel);
  if (pkgMatch?.[1]) {
    const pkgName = `@campuz360/${pkgMatch[1]}`;
    const entries = exportMap.get(pkgName);
    return entries
      ? `Use a public entry point: ${formatPublicEntries(pkgName, entries)}.`
      : 'Use the owning workspace package name instead of relative traversal.';
  }
  const appMatch = /^apps\/([^/]+)(?:\/|$)/.exec(rel);
  if (appMatch?.[1]) {
    return `Do not import from apps/${appMatch[1]}; use route links (e.g. href="/${appMatch[1]}") or move shared code to @campuz360/*.`;
  }
  return 'Keep imports inside the owning app or package.';
}

export function checkFileImports(options: {
  repoRoot: string;
  unitRoot: string;
  filePath: string;
  code: string;
  exportMap: ExportMap;
  exceptions?: readonly ImportBoundaryException[];
}): BoundaryViolation[] {
  const { repoRoot, unitRoot, filePath, code, exportMap, exceptions = IMPORT_BOUNDARY_EXCEPTIONS } = options;
  const relFile = normalize(path.relative(repoRoot, filePath));
  const isExempt = (specifier: string) =>
    exceptions.some((ex) => ex.file === relFile && ex.specifier === specifier && ex.reason.trim().length > 0);
  const escapesUnit = (resolved: string) => !resolved.startsWith(`${unitRoot}${path.sep}`) && resolved !== unitRoot;
  const violations: BoundaryViolation[] = [];

  for (const { specifier, line } of extractImportSpecifiers(code, filePath)) {
    if (isExempt(specifier)) continue;

    if (specifier.startsWith('.')) {
      const resolved = path.resolve(path.dirname(filePath), specifier);
      if (escapesUnit(resolved)) {
        violations.push({
          file: relFile,
          line,
          specifier,
          message: 'Relative import escapes its app/package boundary.',
          suggestion: suggestForEscape(repoRoot, resolved, exportMap),
        });
      } else if (relFile.startsWith('apps/') && /^\.\.(?:\/\.\.)+(?:\/|$)/.test(specifier)) {
        const aliasTarget = normalize(path.relative(unitRoot, resolved));
        const suggestion = aliasTarget ? `Use "@/` + `${aliasTarget}".` : 'Use the app-local "@/" alias.';
        violations.push({
          file: relFile,
          line,
          specifier,
          message: 'App-local import goes two or more directories up.',
          suggestion,
        });
      }
      continue;
    }

    if (specifier.startsWith('@/')) {
      const resolved = path.resolve(unitRoot, specifier.slice(2));
      if (escapesUnit(resolved)) {
        violations.push({
          file: relFile,
          line,
          specifier,
          message: 'Alias import escapes its app/package boundary.',
          suggestion: suggestForEscape(repoRoot, resolved, exportMap),
        });
      }
      continue;
    }

    if (/(?:^|\/)(?:apps|packages)\//.test(specifier)) {
      const pkgMatch = /(?:^|\/)packages\/([^/]+)/.exec(specifier);
      const pkgName = pkgMatch?.[1] ? `@campuz360/${pkgMatch[1]}` : '';
      const suggestion = exportMap.has(pkgName)
        ? `Use a public entry point: ${formatPublicEntries(pkgName, exportMap.get(pkgName)!)}.`
        : 'Use a declared @campuz360/* package export or app-local @/ alias instead.';
      violations.push({ file: relFile, line, specifier, message: 'Direct workspace path import is disallowed.', suggestion });
      continue;
    }

    if (specifier.startsWith('@campuz360/')) {
      const [, pkg, ...rest] = specifier.split('/');
      const pkgName = `@campuz360/${pkg}`;
      const subpath = rest.length ? `./${rest.join('/')}` : '.';
      const allowed = exportMap.get(pkgName);
      if (!allowed) {
        violations.push({
          file: relFile,
          line,
          specifier,
          message: `Unknown workspace package "${pkgName}".`,
          suggestion: `Use one of: ${[...exportMap.keys()].join(', ')}.`,
        });
      } else if (!allowed.has(subpath)) {
        violations.push({
          file: relFile,
          line,
          specifier,
          message: `Private or undeclared subpath "${subpath}" in ${pkgName}.`,
          suggestion: `Use a public entry point: ${formatPublicEntries(pkgName, allowed)}.`,
        });
      }
    }
  }
  return violations;
}

export function scanWorkspaceImportBoundaries(
  repoRoot: string,
  exceptions: readonly ImportBoundaryException[] = IMPORT_BOUNDARY_EXCEPTIONS,
): BoundaryViolation[] {
  const exportMap = loadWorkspaceExports(repoRoot);
  const violations: BoundaryViolation[] = [];
  for (const group of ['apps', 'packages'] as const) {
    const groupDir = path.join(repoRoot, group);
    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const unitRoot = path.join(groupDir, entry.name);
      for (const filePath of collectSourceFiles(unitRoot)) {
        const code = readFileSync(filePath, 'utf8');
        violations.push(...checkFileImports({ repoRoot, unitRoot, filePath, code, exportMap, exceptions }));
      }
    }
  }
  return violations;
}
