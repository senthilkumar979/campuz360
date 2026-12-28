#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const wantLocal = args.includes('--local');
const wantRemote = args.includes('--remote');
const skipConfirm = args.includes('--yes');

if (wantLocal && wantRemote) {
  console.error('Use either --local or --remote, not both.');
  process.exit(1);
}

const seedFile = path.join(root, 'supabase', 'seed.sql');
if (!existsSync(seedFile)) {
  console.error('Missing supabase/seed.sql');
  process.exit(1);
}

const useRemote = wantRemote || !wantLocal;
const cliArgs = ['supabase', 'db', 'query', '--file', 'supabase/seed.sql'];
if (useRemote) {
  cliArgs.push('--remote');
  if (skipConfirm) cliArgs.push('--yes');
}

if (useRemote) {
  const linkedPath = path.join(root, 'supabase', '.temp', 'linked-project.json');
  if (!existsSync(linkedPath)) {
    console.error(
      [
        'No linked Supabase project found.',
        'Link YOUR project first:',
        '  npx supabase login',
        '  npx supabase link --project-ref <YOUR_PROJECT_REF>',
        'Then re-run: pnpm db:seed',
      ].join('\n'),
    );
    process.exit(1);
  }

  const linked = JSON.parse(readFileSync(linkedPath, 'utf8'));
  console.log(`Seeding hosted project: ${linked.name} (${linked.ref})`);
  console.log('This must be YOUR Supabase project. If it is not, stop and run:');
  console.log('  npx supabase link --project-ref <YOUR_PROJECT_REF>');
} else {
  console.log('Seeding the local Supabase database from supabase/seed.sql');
}

const result = spawnSync('npx', cliArgs, {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
