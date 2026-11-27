import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  const vars = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) vars[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return vars;
}

const ref = process.env.SUPABASE_PROJECT_REF || readEnvFile(join(root, '.env')).SUPABASE_PROJECT_REF;
if (!ref) {
  console.error('SUPABASE_PROJECT_REF is not set. Add it to the root .env file (see .env.example).');
  process.exit(1);
}

const result = spawnSync('npx', ['supabase', 'gen', 'types', 'typescript', '--project-id', ref], {
  cwd: root,
  encoding: 'utf8',
  shell: process.platform === 'win32',
  stdio: ['inherit', 'pipe', 'inherit'],
  maxBuffer: 20 * 1024 * 1024,
});

if (result.status !== 0 || !result.stdout) {
  console.error('Type generation failed.');
  process.exit(result.status ?? 1);
}

for (const project of ['app', 'admin-web']) {
  const out = join(root, project, 'src', 'types', 'database.ts');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, result.stdout);
  console.log(`Wrote ${out}`);
}
