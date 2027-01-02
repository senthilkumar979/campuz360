import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export type ExportMap = ReadonlyMap<string, ReadonlySet<string>>;

const SHARED_PACKAGES = ['auth', 'ui', 'contracts', 'config'] as const;
const IGNORED_DIRS = new Set(['node_modules', '.next', '.turbo', '.git', 'dist', 'content', 'public']);
const SOURCE_EXT = /\.(?:ts|tsx|mjs|js|jsx|cjs)$/;
const MOCK_CALLS = new Set(['mock', 'doMock', 'importActual']);

export function loadWorkspaceExports(repoRoot: string): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const pkg of SHARED_PACKAGES) {
    const manifestPath = path.join(repoRoot, 'packages', pkg, 'package.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { exports?: Record<string, string> };
    map.set(`@campuz360/${pkg}`, new Set(Object.keys(manifest.exports ?? {})));
  }
  return map;
}

function getLine(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
}

export function extractImportSpecifiers(code: string, fileName: string): { specifier: string; line: number }[] {
  const kind = fileName.endsWith('.tsx') || fileName.endsWith('.jsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, kind);
  const found: { specifier: string; line: number }[] = [];
  const push = (node: ts.Node | undefined) => {
    if (node && ts.isStringLiteralLike(node)) found.push({ specifier: node.text, line: getLine(sf, node) });
  };
  const visit = (node: ts.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      push(node.moduleSpecifier);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      push(node.moduleReference.expression);
    } else if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      const expr = node.expression;
      const isDynamicImport = expr.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(expr) && expr.text === 'require';
      const isViMock =
        ts.isPropertyAccessExpression(expr) &&
        ts.isIdentifier(expr.expression) &&
        expr.expression.text === 'vi' &&
        MOCK_CALLS.has(expr.name.text);
      if (isDynamicImport || isRequire || isViMock) push(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

export function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectSourceFiles(full));
    else if (SOURCE_EXT.test(entry.name)) out.push(full);
  }
  return out;
}
