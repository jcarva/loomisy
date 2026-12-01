import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { evaluate } from '../hooks/session-start.mjs';
import { ROOT } from '../lib/hook-io.mjs';

const root = '/w/repo';
const config = {
  worktreesDir: '.worktrees',
  signing: { publicKey: '~/.ssh/k.pub' },
};
const goodProbe = {
  repoIsRepo: true,
  repoHooksPath: path.join(root, 'harness', 'git-hooks'),
  signingFingerprint: 'SHA256:abc',
  agentFingerprints: ['SHA256:abc'],
};
const ids = (list) => list.map((l) => l.slice(1, 3));

test('all checks pass from the repo root with a healthy environment', () => {
  const r = evaluate({ input: { cwd: root }, root, config, probe: goodProbe });
  assert.deepEqual(r.warn, []);
  assert.deepEqual(ids(r.ok), ['S1', 'S2', 'S3']);
});

test('S1 warns when launched inside a worktree: its hooks would not be the main checkout\'s', () => {
  const r = evaluate({ input: { cwd: `${root}/.worktrees/feat-1` }, root, config, probe: goodProbe });
  assert.match(r.warn.find((w) => w.startsWith('[S1]')), /inside a worktree/);
});

test('S1 warns when launched from a subfolder of the main checkout', () => {
  const r = evaluate({ input: { cwd: `${root}/src` }, root, config, probe: goodProbe });
  assert.ok(ids(r.warn).includes('S1'));
});

test('S1 warns when launched from an unrelated directory', () => {
  const r = evaluate({ input: { cwd: '/elsewhere' }, root, config, probe: goodProbe });
  assert.ok(ids(r.warn).includes('S1'));
});

test('S1 does not confuse a sibling directory with the worktrees prefix', () => {
  const r = evaluate({ input: { cwd: `${root}/.worktrees-old` }, root, config, probe: goodProbe });
  assert.match(r.warn.find((w) => w.startsWith('[S1]')), /not the repo root/);
});

test('S2 is fine before the repo exists', () => {
  const r = evaluate({ input: { cwd: root }, root, config, probe: { ...goodProbe, repoIsRepo: false } });
  assert.ok(ids(r.ok).includes('S2'));
});

test('S2 warns when the hooks path is unset or wrong', () => {
  for (const hp of ['', '.husky/_']) {
    const r = evaluate({ input: { cwd: root }, root, config, probe: { ...goodProbe, repoHooksPath: hp } });
    assert.ok(ids(r.warn).includes('S2'), `hooksPath=${hp}`);
  }
});

test('S3 warns when the signing key is not in ssh-agent', () => {
  const r = evaluate({ input: { cwd: root }, root, config, probe: { ...goodProbe, agentFingerprints: [] } });
  assert.ok(ids(r.warn).includes('S3'));
});

test('S3 warns when the public key is missing', () => {
  const r = evaluate({ input: { cwd: root }, root, config, probe: { ...goodProbe, signingFingerprint: '' } });
  assert.match(r.warn.find((w) => w.startsWith('[S3]')), /not found/);
});

test('S0 writes a per-session marker and reports through the SessionStart contract', () => {
  const id = `test-${process.pid}-x/../y`; // also proves the id is sanitised into one file name
  const r = spawnSync(process.execPath, ['harness/hooks/session-start.mjs'], { cwd: ROOT, input: JSON.stringify({ session_id: id, cwd: ROOT, source: 'startup' }), encoding: 'utf8' });
  const out = JSON.parse(r.stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(out.hookSpecificOutput.additionalContext, /\[S0\] hooks active/);
  const marker = path.join(ROOT, '.claude', 'state', 'sessions', `${id.replace(/[^\w.-]/g, '_')}.json`);
  assert.ok(fs.existsSync(marker));
  fs.rmSync(marker);
});
