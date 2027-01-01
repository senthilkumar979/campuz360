import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import * as authRoot from '@campuz360/auth';
import { describe, expect, it } from 'vitest';

const SHELL_DIR = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(SHELL_DIR, '..', '..');
const PACKAGES_DIR = path.join(REPO_ROOT, 'packages');
const SHARED_PACKAGES = ['auth', 'ui', 'contracts', 'config'] as const;
const IGNORED_DIRS = new Set(['node_modules', '.next', '.turbo', 'content', 'public']);
const SOURCE_EXT = /\.(?:ts|tsx|mjs)$/;
const IMPORT_SPECIFIER =
  /(?:from\s+|import\s*\(\s*|importActual(?:<[^>]*>)?\s*\(\s*|vi\.mock\s*\(\s*|^\s*import\s+)['"]([^'"]+)['"]/gm;

interface PackageManifest {
  name: string;
  exports?: Record<string, string>;
}

function readPackageExports(pkg: string): Set<string> {
  const manifestPath = path.join(PACKAGES_DIR, pkg, 'package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest;
  return new Set(Object.keys(manifest.exports ?? {}));
}

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (SOURCE_EXT.test(entry.name) && fullPath !== import.meta.filename) {
      files.push(fullPath);
    }
  }
  return files;
}

function extractSpecifiers(content: string): string[] {
  const matches: string[] = [];
  for (const match of content.matchAll(IMPORT_SPECIFIER)) {
    const specifier = match[1];
    if (specifier) matches.push(specifier);
  }
  return matches;
}

function resolveWithShellTsconfig(specifier: string): string | undefined {
  const configPath = path.join(SHELL_DIR, 'tsconfig.json');
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, SHELL_DIR);
  const containingFile = path.join(SHELL_DIR, 'app', 'page.tsx');
  const result = ts.resolveModuleName(specifier, containingFile, parsed.options, ts.sys);
  return result.resolvedModule?.resolvedFileName;
}

describe('Shell workspace package exports boundary', () => {
  const exportMap = new Map<string, Set<string>>(
    SHARED_PACKAGES.map((pkg) => [`@campuz360/${pkg}`, readPackageExports(pkg)]),
  );

  it('keeps explicit non-wildcard exports on all shared packages', () => {
    for (const [name, exportsSet] of exportMap) {
      expect(exportsSet.size, `${name} should declare exports`).toBeGreaterThan(0);
      for (const subpath of exportsSet) {
        expect(subpath, `${name} export "${subpath}" must not use wildcards`).not.toContain('*');
      }
    }
  });

  it('has no cross-workspace relative imports or private package subpaths in apps/shell', () => {
    const violations: string[] = [];

    for (const file of collectSourceFiles(SHELL_DIR)) {
      const relativeFile = path.relative(REPO_ROOT, file);
      const specifiers = extractSpecifiers(readFileSync(file, 'utf8'));

      for (const specifier of specifiers) {
        if (specifier.startsWith('.')) {
          const resolved = path.resolve(path.dirname(file), specifier);
          if (!resolved.startsWith(`${SHELL_DIR}${path.sep}`) && resolved !== SHELL_DIR) {
            violations.push(`${relativeFile}: relative import escapes apps/shell -> ${specifier}`);
          }
          continue;
        }

        if (/(?:^|\/)(?:apps|packages)\//.test(specifier)) {
          violations.push(`${relativeFile}: direct workspace path import -> ${specifier}`);
          continue;
        }

        if (specifier.startsWith('@campuz360/')) {
          const [, pkg, ...rest] = specifier.split('/');
          const pkgName = `@campuz360/${pkg}`;
          const subpath = rest.length ? `./${rest.join('/')}` : '.';
          const allowed = exportMap.get(pkgName);
          if (!allowed) {
            violations.push(`${relativeFile}: unknown workspace package -> ${specifier}`);
          } else if (!allowed.has(subpath)) {
            violations.push(`${relativeFile}: private subpath "${subpath}" in ${pkgName}`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('resolves supported public package entry points', () => {
    const publicEntries = [
      '@campuz360/auth',
      '@campuz360/auth/server',
      '@campuz360/auth/client',
      '@campuz360/auth/middleware',
      '@campuz360/ui',
      '@campuz360/contracts',
    ];

    for (const specifier of publicEntries) {
      expect(resolveWithShellTsconfig(specifier), `${specifier} should resolve`).toBeTruthy();
    }
  });

  it('blocks intentionally private package paths under bundler resolution', () => {
    const privatePaths = [
      '@campuz360/auth/src/env',
      '@campuz360/auth/src/urls',
      '@campuz360/ui/src/lib/cn',
      '@campuz360/contracts/src/modules',
    ];

    for (const specifier of privatePaths) {
      expect(existsSync(path.join(REPO_ROOT, specifier.replace('@campuz360/', 'packages/') + '.ts'))).toBe(true);
      expect(resolveWithShellTsconfig(specifier), `${specifier} must not resolve`).toBeUndefined();
    }
  });

  it('does not expose server-only auth helpers from @campuz360/auth root', () => {
    const rootKeys = Object.keys(authRoot);
    expect(rootKeys).not.toContain('createClient');
    expect(rootKeys).not.toContain('getUser');
    expect(rootKeys).not.toContain('getUserPermissions');
    expect(rootKeys).not.toContain('userHasPermission');
    expect(rootKeys).not.toContain('updateSession');
  });
});
