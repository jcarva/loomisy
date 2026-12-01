#!/usr/bin/env node
// Worktrees of this repo, one per change (ADR-0004). They live in the git-ignored worktrees directory
// and share the repo's local config (identity, signing, hooks path pointing at the main checkout).
//   worktree.mjs create <branch> [--no-install]   new branch from origin/<default>, then npm ci if package.json exists
//   worktree.mjs path <branch>                    print the worktree path
//   worktree.mjs remove <branch>                  refuses if the worktree has uncommitted changes
//   worktree.mjs list
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, loadConfig } from '../lib/hook-io.mjs';
import { dirName } from '../lib/paths.mjs';

export { dirName };

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function run(argv, { root = ROOT, cfg = loadConfig('project'), install = (dir) => execFileSync('npm', ['ci'], { cwd: dir, stdio: 'inherit' }) } = {}) {
  const [cmd, branch, ...rest] = argv;
  // Never query git before the repo exists: it would answer for an enclosing repository, if any.
  if (!fs.existsSync(path.join(root, '.git'))) throw new Error('the repo is not set up (run setup-repo)');
  const main = cfg.project.defaultBranch ?? 'main';
  const base = path.join(root, cfg.worktreesDir);

  if (cmd === 'list') return git(root, ['worktree', 'list']);
  if (!branch) throw new Error(`${cmd} needs a branch`);
  if (branch === main) throw new Error(`no worktree for ${main}`);
  if (!/^[a-z]+\/[a-z0-9][a-z0-9.-]*$/.test(branch)) throw new Error(`branch "${branch}" must look like <type>/<slug> (lowercase)`);
  const dir = path.join(base, dirName(branch));

  if (cmd === 'path') return dir;
  if (cmd === 'create') {
    if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
    git(root, ['fetch', '-q', 'origin']);
    fs.mkdirSync(base, { recursive: true });
    git(root, ['worktree', 'add', '-q', '-b', branch, dir, `origin/${main}`]);
    if (!rest.includes('--no-install') && fs.existsSync(path.join(dir, 'package.json'))) install(dir);
    return dir;
  }
  if (cmd === 'remove') {
    if (!fs.existsSync(dir)) throw new Error(`no worktree at ${dir}`);
    if (git(dir, ['status', '--porcelain'])) throw new Error(`${dir} has uncommitted changes; not removing`);
    git(root, ['worktree', 'remove', dir]);
    return `removed ${dir}`;
  }
  throw new Error(`unknown command "${cmd}"`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try { process.stdout.write(run(process.argv.slice(2)) + '\n'); }
  catch (e) { process.stderr.write(`worktree: ${e.message}\n`); process.exit(1); }
}
