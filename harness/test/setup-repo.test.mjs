// setup-repo in a throwaway HOME: it configures a fresh repo so that the real git hooks pass,
// it is idempotent, and it refuses a wrong origin or an unexpected identity.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { setup } from '../scripts/setup-repo.mjs';
import { cfg as realCfg, root as REAL } from './helpers.mjs';

const EMAIL = 'test.user@example.invalid';
const cfg = { ...realCfg, identity: { ...realCfg.identity, allowedEmails: [EMAIL] } };
let home, fakeRoot, savedEnv;
const git = (...args) => spawnSync('git', args, { cwd: fakeRoot, encoding: 'utf8', env: process.env });

before(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-test-'));
  savedEnv = { HOME: process.env.HOME, GIT_CONFIG_GLOBAL: process.env.GIT_CONFIG_GLOBAL, GIT_CONFIG_NOSYSTEM: process.env.GIT_CONFIG_NOSYSTEM };
  Object.assign(process.env, { HOME: home, GIT_CONFIG_GLOBAL: path.join(home, '.gitconfig'), GIT_CONFIG_NOSYSTEM: '1' });
  fs.mkdirSync(path.join(home, '.ssh'), { mode: 0o700 });
  spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', path.join(home, '.ssh', 'id_ed25519')]);
  fs.writeFileSync(process.env.GIT_CONFIG_GLOBAL, `[user]\n\tname = Test User\n\temail = ${EMAIL}\n`);
  // A fake repo root whose harness/ and config/ point at the real ones.
  fakeRoot = path.join(home, 'repo');
  fs.mkdirSync(path.join(fakeRoot, 'config'), { recursive: true });
  fs.symlinkSync(path.join(REAL, 'harness'), path.join(fakeRoot, 'harness'));
  for (const f of ['project.json', 'guard.json']) fs.copyFileSync(path.join(REAL, 'config', f), path.join(fakeRoot, 'config', f));
});

after(() => {
  for (const [k, v] of Object.entries(savedEnv)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  fs.rmSync(home, { recursive: true, force: true });
});

test('check mode before init reports everything and changes nothing', () => {
  const actions = setup({ root: fakeRoot, cfg, home, check: true });
  assert.ok(actions.includes('git init -b main'));
  assert.ok(actions.includes(`remote origin -> ${cfg.project.remote}`));
  assert.ok(actions.some((a) => a.startsWith('core.hooksPath: "(unset)"')));
  assert.ok(!fs.existsSync(path.join(fakeRoot, '.git')));
});

test('an email outside identity.allowedEmails is refused', () => {
  assert.throws(() => setup({ root: fakeRoot, cfg: { ...cfg, identity: { allowedEmails: ['someone@example.invalid'] } }, home, check: true }), /not in config\/project\.json identity\.allowedEmails/);
});

test('a fresh setup configures init, origin, identity, signing, a committed allowed-signers file and the hooks path', () => {
  setup({ root: fakeRoot, cfg, home });
  assert.equal(git('remote', 'get-url', 'origin').stdout.trim(), cfg.project.remote);
  assert.equal(git('config', '--local', 'user.email').stdout.trim(), EMAIL);
  assert.equal(git('config', '--local', 'commit.gpgsign').stdout.trim(), 'true');
  assert.equal(git('config', '--local', 'core.hooksPath').stdout.trim(), path.join(fakeRoot, 'harness', 'git-hooks'), 'absolute path to the main checkout');
  assert.match(fs.readFileSync(path.join(fakeRoot, cfg.signing.allowedSigners), 'utf8'), new RegExp(`^${EMAIL.replace(/\./g, '\\.')} namespaces="git" ssh-ed25519 `));
});

test('after setup, a clean first commit on main passes the real hooks with a good signature', () => {
  fs.writeFileSync(path.join(fakeRoot, 'README.md'), '# app\n');
  assert.equal(git('add', 'README.md', 'config').status, 0);
  const r = git('commit', '-q', '-m', 'chore: initial commit');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(git('log', '-1', '--format=%G?').stdout.trim(), 'G');
});

test('setup is idempotent; check mode reports drift without changing anything', () => {
  assert.deepEqual(setup({ root: fakeRoot, cfg, home }), []);
  assert.equal(fs.readFileSync(path.join(fakeRoot, cfg.signing.allowedSigners), 'utf8').trim().split('\n').length, 1);
  assert.equal(git('config', '--local', 'core.hooksPath', 'harness/git-hooks').status, 0); // relative: a worktree would run its own copy
  assert.ok(setup({ root: fakeRoot, cfg, home, check: true }).some((a) => a.startsWith('core.hooksPath')));
  assert.equal(git('config', '--local', 'core.hooksPath').stdout.trim(), 'harness/git-hooks');
  setup({ root: fakeRoot, cfg, home });
  assert.equal(git('config', '--local', 'core.hooksPath').stdout.trim(), path.join(fakeRoot, 'harness', 'git-hooks'));
});

test('a different origin is refused, not overwritten', () => {
  assert.equal(git('remote', 'set-url', 'origin', 'https://example.invalid/other.git').status, 0);
  assert.throws(() => setup({ root: fakeRoot, cfg, home }), /origin is https:\/\/example\.invalid\/other\.git/);
});
