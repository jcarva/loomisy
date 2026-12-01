import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { run, dirName } from '../scripts/worktree.mjs';
import { cfg } from './helpers.mjs';

let base, root, installs;
const sh = (cwd, ...args) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const wt = (...argv) => run(argv, { root, cfg, install: (d) => installs.push(d) });
const noHooks = ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null'];

before(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-'));
  const remote = path.join(base, 'remote.git');
  sh(base, 'init', '-q', '--bare', '-b', 'main', remote); // so the clone checks out main
  const seed = path.join(base, 'seed');
  sh(base, 'init', '-q', '-b', 'main', seed);
  fs.writeFileSync(path.join(seed, 'package.json'), '{}\n');
  fs.writeFileSync(path.join(seed, '.gitignore'), `/${cfg.worktreesDir}/\n`);
  sh(seed, ...noHooks, 'add', '.');
  sh(seed, ...noHooks, 'commit', '-q', '-m', 'chore: seed');
  sh(seed, ...noHooks, 'push', '-q', remote, 'main');
  root = path.join(base, 'repo');
  sh(base, 'clone', '-q', remote, root);
  installs = [];
});
after(() => fs.rmSync(base, { recursive: true, force: true }));

test('refuses to run before the repo exists', () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-empty-'));
  assert.throws(() => run(['list'], { root: empty, cfg }), /not set up/);
});

test('create: a branch from origin/main inside the repo\'s worktrees dir, with install', () => {
  const dir = wt('create', 'feat/3-camera-screen');
  assert.equal(dir, path.join(root, cfg.worktreesDir, 'feat-3-camera-screen'));
  assert.equal(sh(dir, 'rev-parse', '--abbrev-ref', 'HEAD'), 'feat/3-camera-screen');
  assert.deepEqual(installs, [dir]);
  assert.equal(sh(root, 'status', '--porcelain'), '', 'the worktrees dir is ignored by the main checkout');
  assert.throws(() => wt('create', 'feat/3-camera-screen'), /already exists/);
  assert.throws(() => wt('create', 'main'), /no worktree for main/);
  assert.throws(() => wt('create', 'Feat/X Y'), /must look like/);
});

test('harness and docs branches get worktrees too', () => {
  assert.equal(path.basename(wt('create', 'harness/tighten-b9', '--no-install')), 'harness-tighten-b9');
  assert.equal(path.basename(wt('create', 'docs/capture-spec', '--no-install')), 'docs-capture-spec');
});

test('remove refuses uncommitted changes, then removes a clean worktree', () => {
  const dir = wt('path', 'feat/3-camera-screen');
  fs.writeFileSync(path.join(dir, 'x.txt'), 'x');
  assert.throws(() => wt('remove', 'feat/3-camera-screen'), /uncommitted changes/);
  fs.rmSync(path.join(dir, 'x.txt'));
  wt('remove', 'feat/3-camera-screen');
  assert.ok(!fs.existsSync(dir));
});

test('directory names are safe', () => {
  assert.equal(dirName('feat/12-a b:c'), 'feat-12-a-b-c');
});
