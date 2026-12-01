// Integration: real git, real SSH signing, the real dispatcher as core.hooksPath.
// Everything runs in a throwaway HOME, so the user's git config and keys are never touched.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, fakeSecret } from './helpers.mjs';

let home, repo, remote, env;
const ID = { name: 'Test User', email: 'test.user@example.invalid' };

const sh = (cwd, cmd, args, extra = {}) => spawnSync(cmd, args, { cwd, env, encoding: 'utf8', ...extra });
const git = (...args) => sh(repo, 'git', args);
const ok = (r) => { assert.equal(r.status, 0, `${r.stderr}${r.stdout}`); return r; };
const no = (r, re) => { assert.notEqual(r.status, 0, 'expected the hook to block'); if (re) assert.match(r.stderr, re); return r; };
const file = (rel, text) => { fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); fs.writeFileSync(path.join(repo, rel), text); };
const commit = (msg, ...extra) => git(...extra, 'commit', '-q', '-m', msg);
const unstage = (...rels) => { ok(git('reset', '-q', '--', ...rels)); for (const r of rels) fs.rmSync(path.join(repo, r), { recursive: true, force: true }); };

before(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-test-'));
  env = { PATH: process.env.PATH, HOME: home, GIT_CONFIG_GLOBAL: path.join(home, '.gitconfig'), GIT_CONFIG_NOSYSTEM: '1', LANG: 'C.UTF-8' };
  fs.mkdirSync(path.join(home, '.ssh'), { mode: 0o700 });
  ok(sh(home, 'ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'test', '-f', path.join(home, '.ssh', 'id_ed25519')]));
  const pub = fs.readFileSync(path.join(home, '.ssh', 'id_ed25519.pub'), 'utf8').trim();
  fs.writeFileSync(path.join(home, 'allowed_signers'), `${ID.email} namespaces="git" ${pub}\n`);
  fs.writeFileSync(env.GIT_CONFIG_GLOBAL, `[user]\n\tname = ${ID.name}\n\temail = ${ID.email}\n[init]\n\tdefaultBranch = main\n`);

  remote = path.join(home, 'remote.git');
  ok(sh(home, 'git', ['init', '-q', '--bare', remote]));
  repo = path.join(home, 'repo');
  ok(sh(home, 'git', ['init', '-q', '-b', 'main', repo]));
  for (const [k, v] of [
    ['user.name', ID.name], ['user.email', ID.email], ['gpg.format', 'ssh'],
    ['user.signingkey', path.join(home, '.ssh', 'id_ed25519.pub')], ['commit.gpgsign', 'true'],
    ['gpg.ssh.allowedSignersFile', path.join(home, 'allowed_signers')],
    ['core.hooksPath', path.join(root, 'harness', 'git-hooks')], ['remote.origin.url', remote],
    ['remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*'],
  ]) ok(git('config', k, v));
  // Bootstrap: before main is published, harness files may be committed on main (P1 not enforced yet).
  file('.gitignore', 'node_modules/\n');
  file('README.md', '# app\n');
  file('harness/hooks/x.mjs', '// harness\n');
  ok(git('add', '.'));
  ok(git('commit', '-q', '-m', 'chore: initial commit'));
  ok(git('push', '-q', 'origin', 'main')); // creating main on an empty remote is allowed once
  ok(git('switch', '-q', '-c', 'feat/1-thing'));
});

after(() => fs.rmSync(home, { recursive: true, force: true }));

test('a clean, signed commit by the pinned identity passes and verifies as G', () => {
  file('src/a.ts', 'export const a = 1;\n');
  ok(git('add', '.'));
  ok(commit('feat: add a (#1)'));
  assert.equal(git('log', '-1', '--format=%G?').stdout.trim(), 'G');
});

test('commit-msg blocks AI attribution and non-conventional subjects; harness words are fine', () => {
  file('src/b.ts', 'export const b = 2;\n');
  ok(git('add', '.'));
  no(commit('feat: add b\n\nCo-Authored-By: Someone <noreply@example.com>'), /AI attribution/);
  no(commit('feat: add b\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)'), /AI attribution/);
  no(commit('added b'), /Conventional Commit/);
  ok(commit('feat: add b, as the CLAUDE.md rules ask'));
});

test('pre-commit blocks secret files and credential-shaped lines', () => {
  file('android/app/release.keystore', 'binary\n');
  ok(git('add', '-f', 'android/app/release.keystore'));
  no(commit('chore: add keystore'), /secret file: android\/app\/release\.keystore/);
  unstage('android');

  file('src/c.ts', `export const key = "${fakeSecret.google}";\n`);
  ok(git('add', '.'));
  no(commit('feat: add c'), /credential-shaped text in src\/c\.ts/);
  file('src/c.ts', 'export const key = process.env.EXPO_PUBLIC_KEY;\n');
  ok(git('add', '.'));
  ok(commit('feat: add c'));
});

test('P1: item branches never touch protected paths; harness branches touch only those and docs', () => {
  file('harness/hooks/x.mjs', '// weakened\n');
  ok(git('add', '.'));
  no(commit('chore: tweak guard'), /\[P1\] protected harness paths changed on "feat\/1-thing"/);
  ok(git('checkout', '-q', '--', '.'));
  ok(git('reset', '-q', '--hard'));

  ok(git('switch', '-q', '-c', 'harness/tighten', 'origin/main'));
  file('harness/hooks/x.mjs', '// tightened\n');
  file('docs/adr/0006-tighten.md', '# ADR\n');
  ok(git('add', '.'));
  ok(commit('chore: tighten the guard'));
  file('src/d.ts', 'export const d = 4;\n');
  ok(git('add', '.'));
  no(commit('feat: sneak app code into a harness PR'), /\[P1\] a harness branch changes only protected paths and docs/);
  unstage('src');
  ok(git('switch', '-q', 'feat/1-thing'));
});

test('pre-commit blocks a changed identity and disabled signing', () => {
  file('src/e.ts', 'export const e = 5;\n');
  ok(git('add', '.'));
  no(git('-c', 'user.email=someone@example.invalid', 'commit', '-q', '-m', 'feat: add e'), /pinned user identity/);
  no(git('-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'feat: add e'), /commit\.gpgsign is not true/);
  ok(commit('feat: add e'));
});

test('lint-staged runs after the guard checks when installed, and can block', () => {
  const bin = path.join(repo, 'node_modules', '.bin', 'lint-staged');
  file('node_modules/.bin/lint-staged', '#!/bin/sh\necho "lint-staged ran" >&2\nexit 1\n');
  fs.chmodSync(bin, 0o755);
  file('src/f.ts', 'export const f = 6;\n');
  ok(git('add', 'src'));
  no(commit('feat: add f'), /lint-staged ran/);
  file('node_modules/.bin/lint-staged', '#!/bin/sh\necho "lint-staged ran" >&2\n');
  const r = ok(commit('feat: add f'));
  assert.match(r.stderr, /lint-staged ran/);
  fs.rmSync(path.join(repo, 'node_modules'), { recursive: true });
});

test('pre-push allows a feature branch of clean signed commits', () => {
  ok(git('push', '-q', '-u', 'origin', 'feat/1-thing'));
});

test('bootstrap is checked too: creating main with a bad commit is blocked', () => {
  const r2 = path.join(home, 'remote2.git');
  ok(sh(home, 'git', ['init', '-q', '--bare', r2]));
  ok(git('remote', 'add', 'second', r2));
  ok(git('-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'wip'));
  const r = no(git('push', 'second', 'HEAD:main'));
  assert.match(r.stderr, /signature status "N"/);
  assert.doesNotMatch(r.stderr, /pushing to main is not allowed/);
  ok(git('reset', '-q', '--hard', 'HEAD~1'));
  ok(git('remote', 'remove', 'second'));
});

test('pre-push blocks main, deletions and force-pushes', () => {
  no(git('push', 'origin', 'feat/1-thing:main'), /pushing to main is not allowed/);
  no(git('push', 'origin', '--delete', 'feat/1-thing'), /deleting refs\/heads\/feat\/1-thing/);
  ok(git('commit', '-q', '--amend', '-m', 'feat: add f, amended'));
  no(git('push', '--force', 'origin', 'feat/1-thing'), /force-push/);
});

test('pre-push catches commits that skipped the commit hooks: unsigned, attributed, bad subject', () => {
  ok(git('switch', '-q', '-c', 'feat/2-bypass', 'origin/feat/1-thing'));
  file('src/g.ts', 'export const g = 7;\n');
  ok(git('add', '.'));
  ok(git('-c', 'commit.gpgsign=false', 'commit', '-q', '--no-verify', '-m', 'wip\n\nCo-Authored-By: x <x@y.z>'));
  const r = no(git('push', 'origin', 'feat/2-bypass'));
  assert.match(r.stderr, /signature status "N"/);
  assert.match(r.stderr, /AI attribution/);
  assert.match(r.stderr, /Conventional Commit/);
});

test('the shim fails closed when the dispatcher is missing', () => {
  const bare = fs.mkdtempSync(path.join(home, 'shim-'));
  fs.copyFileSync(path.join(root, 'harness', 'git-hooks', 'pre-commit'), path.join(bare, 'pre-commit'));
  fs.chmodSync(path.join(bare, 'pre-commit'), 0o755);
  ok(git('config', 'core.hooksPath', bare));
  file('src/h.ts', 'export const h = 8;\n');
  ok(git('add', '.'));
  no(commit('feat: add h'), /dispatcher missing; blocking/);
  ok(git('config', 'core.hooksPath', path.join(root, 'harness', 'git-hooks')));
});
