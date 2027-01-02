import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  IMPORT_BOUNDARY_EXCEPTIONS,
  checkFileImports,
  formatBoundaryViolation,
  loadWorkspaceExports,
  scanWorkspaceImportBoundaries,
} from './import-boundaries';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const SHELL_ROOT = path.join(REPO_ROOT, 'apps', 'shell');
const SHELL_FILE = path.join(SHELL_ROOT, 'app', 'search', 'page.tsx');
const exportMap = loadWorkspaceExports(REPO_ROOT);

// Build synthetic import strings dynamically so SHL-10's regex scanner does not mistake fixture text for real imports.
const imp = (specifier: string) => ['import { x } fr', `om '${specifier}';`].join('');
const sideImp = (specifier: string) => [`imp`, `ort '${specifier}';`].join('');
const dynImp = (specifier: string) => [`const m = imp`, `ort('${specifier}');`].join('');
const reqImp = (specifier: string) => [`const m = req`, `uire('${specifier}');`].join('');
const mockImp = (specifier: string) => [`vi.mo`, `ck('${specifier}', () => ({}));`].join('');

function checkFixture(code: string, exceptions = IMPORT_BOUNDARY_EXCEPTIONS) {
  return checkFileImports({ repoRoot: REPO_ROOT, unitRoot: SHELL_ROOT, filePath: SHELL_FILE, code, exportMap, exceptions });
}

describe('import boundary enforcement (SHL-11)', () => {
  it('allows app-local @/ aliases and short nearby relative imports (./ and ../)', () => {
    const code = [
      imp('@/components/ShellLayout'),
      imp('@/lib/handbook'),
      imp('./Local'),
      imp('../lib/shell-nav'),
      sideImp('./handbook.css'),
    ].join('\n');
    expect(checkFixture(code)).toEqual([]);
  });

  it('rejects app-local relative imports going two or more directories up (../../ or deeper)', () => {
    const code = [imp('../../lib/handbook'), imp('../../components/ShellLayout')].join('\n');
    const violations = checkFixture(code);
    expect(violations).toHaveLength(2);
    expect(formatBoundaryViolation(violations[0]!)).toContain('Use "@/lib/handbook"');
    expect(formatBoundaryViolation(violations[1]!)).toContain('Use "@/components/ShellLayout"');

    const deepFile = path.join(SHELL_ROOT, 'app', 'handbook', '[slug]', 'page.tsx');
    const deepViolations = checkFileImports({
      repoRoot: REPO_ROOT,
      unitRoot: SHELL_ROOT,
      filePath: deepFile,
      code: [imp('../../../lib/handbook'), imp('../../../components/HandbookMarkdown')].join('\n'),
      exportMap,
    });
    expect(deepViolations).toHaveLength(2);
    expect(formatBoundaryViolation(deepViolations[0]!)).toContain('Use "@/lib/handbook"');
    expect(formatBoundaryViolation(deepViolations[1]!)).toContain('Use "@/components/HandbookMarkdown"');
  });

  it('allows documented public workspace package imports', () => {
    const code = [
      imp('@campuz360/auth'),
      imp('@campuz360/auth/server'),
      imp('@campuz360/auth/client'),
      imp('@campuz360/auth/middleware'),
      imp('@campuz360/ui'),
      sideImp('@campuz360/ui/globals.css'),
      imp('@campuz360/contracts'),
    ].join('\n');
    expect(checkFixture(code)).toEqual([]);
  });

  it('ignores disallowed paths inside comments and string literals', () => {
    const code = [
      `// ${imp('../../../packages/ui/src/lib/cn')}`,
      `/* ${imp('@campuz360/auth/src/server')} */`,
      `const doc = "${imp('../../nexus/lib/roles')}";`,
      'export const text = doc;',
    ].join('\n');
    expect(checkFixture(code)).toEqual([]);
  });

  it('rejects @/ alias imports that escape the owning app/package root via ../ traversal', () => {
    const code = [
      imp('@/../../nexus/lib/roles'),
      imp('@/../nexus/lib/roles'),
      imp('@/../../packages/ui/src/lib/cn'),
      dynImp('@/../flow/lib/workflow'),
      imp('@/lib/../components/ShellLayout'),
    ].join('\n');
    const violations = checkFixture(code);
    expect(violations).toHaveLength(4);
    expect(formatBoundaryViolation(violations[0]!)).toContain('apps/shell/app/search/page.tsx:1');
    expect(formatBoundaryViolation(violations[0]!)).toContain('Alias import escapes its app/package boundary.');
    expect(formatBoundaryViolation(violations[0]!)).toContain('Keep imports inside the owning app or package.');
    expect(formatBoundaryViolation(violations[1]!)).toContain('apps/nexus');
    expect(formatBoundaryViolation(violations[1]!)).toContain('href="/nexus"');
    expect(formatBoundaryViolation(violations[2]!)).toContain('@campuz360/ui');
    expect(formatBoundaryViolation(violations[3]!)).toContain('href="/flow"');
  });

  it('allows valid package-local @/ imports and rejects escapes out of packages/*', () => {
    const pkgRoot = path.join(REPO_ROOT, 'packages', 'ui');
    const pkgFile = path.join(pkgRoot, 'src', 'index.ts');
    expect(checkFileImports({ repoRoot: REPO_ROOT, unitRoot: pkgRoot, filePath: pkgFile, code: imp('@/src/lib/cn'), exportMap })).toEqual([]);
    const escaped = checkFileImports({ repoRoot: REPO_ROOT, unitRoot: pkgRoot, filePath: pkgFile, code: imp('@/../../apps/shell/lib/handbook'), exportMap });
    expect(escaped).toHaveLength(1);
    expect(formatBoundaryViolation(escaped[0]!)).toContain('Alias import escapes its app/package boundary.');
    expect(formatBoundaryViolation(escaped[0]!)).toContain('apps/shell');
  });

  it('rejects cross-app relative imports with actionable guidance', () => {
    const violations = checkFixture(imp('../../../nexus/lib/roles'));
    expect(violations).toHaveLength(1);
    const formatted = formatBoundaryViolation(violations[0]!);
    expect(formatted).toContain('apps/shell/app/search/page.tsx:1');
    expect(formatted).toContain('apps/nexus');
    expect(formatted).toContain('href="/nexus"');
  });

  it('rejects relative escapes into packages/* and direct workspace path imports', () => {
    const code = [
      imp('../../../../packages/ui/src/lib/cn'),
      imp('packages/contracts/src/modules'),
    ].join('\n');
    const violations = checkFixture(code);
    expect(violations).toHaveLength(2);
    expect(formatBoundaryViolation(violations[0]!)).toContain('@campuz360/ui');
    expect(formatBoundaryViolation(violations[1]!)).toContain('@campuz360/contracts');
  });

  it('rejects private deep package subpaths, unknown packages, require(), dynamic import, and vi.mock', () => {
    const code = [
      imp('@campuz360/auth/src/server'),
      imp('@campuz360/ui/src/lib/cn'),
      imp('@campuz360/missing'),
      reqImp('../../../../packages/ui/src/lib/cn'),
      dynImp('@campuz360/contracts/src/modules'),
      mockImp('@campuz360/auth/src/env'),
    ].join('\n');
    const violations = checkFixture(code);
    expect(violations).toHaveLength(6);
    expect(formatBoundaryViolation(violations[0]!)).toContain('@campuz360/auth/server');
    expect(formatBoundaryViolation(violations[1]!)).toContain('@campuz360/ui');
    expect(formatBoundaryViolation(violations[2]!)).toContain('Unknown workspace package');
    expect(formatBoundaryViolation(violations[4]!)).toContain('@campuz360/contracts');
    expect(formatBoundaryViolation(violations[5]!)).toContain('@campuz360/auth');
  });

  it('honors only explicit exceptions that include a non-empty justification', () => {
    const code = imp('@campuz360/ui/src/lib/cn');
    const justified = [{ file: 'apps/shell/app/search/page.tsx', specifier: '@campuz360/ui/src/lib/cn', reason: 'Temporary migration' }];
    const blank = [{ file: 'apps/shell/app/search/page.tsx', specifier: '@campuz360/ui/src/lib/cn', reason: '   ' }];
    expect(checkFixture(code, justified)).toEqual([]);
    expect(checkFixture(code, blank)).toHaveLength(1);
  });

  it('keeps explicit non-wildcard exports and non-empty exception reasons', () => {
    for (const [pkgName, entries] of exportMap) {
      expect(entries.size, pkgName).toBeGreaterThan(0);
      for (const key of entries) expect(key, `${pkgName}:${key}`).not.toContain('*');
    }
    for (const ex of IMPORT_BOUNDARY_EXCEPTIONS) {
      expect(ex.reason.trim().length, `${ex.file} -> ${ex.specifier}`).toBeGreaterThan(0);
    }
  });

  it('passes across all seven apps and four shared packages in the workspace', () => {
    const violations = scanWorkspaceImportBoundaries(REPO_ROOT);
    expect(violations.map(formatBoundaryViolation)).toEqual([]);
  }, 15000);
});
