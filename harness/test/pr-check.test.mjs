import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prProblems } from '../scripts/pr-check.mjs';
import { cfg, rules, fakeSecret } from './helpers.mjs';

const me = cfg.identity.allowedEmails[0];
const BODY = 'Closes #3\n\n## What\nx\n\n## Why\ny\n\n## How it was verified\nz\n\n## Known differences\nNone.\n';
const good = { sha: 'a'.repeat(40), email: me, sig: 'G', message: 'feat: camera screen (#3)\n\nRefs #3' };
const pr = (over = {}) => prProblems({ cfg, rules, files: ['src/camera.tsx'], diff: '', commits: [good], labels: [], headRef: 'feat/3-camera', author: 'jcarva', body: BODY, ...over });
const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), problems.join('\n') || '(no problems)');

test('a clean item PR passes', () => {
  assert.deepEqual(pr(), []);
});

test('CI-1 identity, signature and message of every commit', () => {
  has(pr({ commits: [{ ...good, email: 'someone@example.com' }] }), /\[CI-1\] .*not an allowed identity/);
  has(pr({ commits: [{ ...good, sig: 'N' }] }), /\[CI-1\] .*signature status "N"/);
  has(pr({ commits: [{ ...good, sig: 'U' }] }), /\[CI-1\] .*signature status "U"/);
  has(pr({ commits: [{ ...good, message: 'feat: x\n\nCo-Authored-By: y <z@w.x>' }] }), /\[CI-1\] .*AI attribution/);
  has(pr({ commits: [{ ...good, message: 'wip' }] }), /\[CI-1\] .*Conventional Commit/);
});

test('CI-2 protected paths: only on a labelled harness branch, which changes nothing else', () => {
  has(pr({ files: ['src/a.ts', 'harness/hooks/guard-bash.mjs'] }), /\[CI-2\] protected harness paths changed on "feat\/3-camera"/);
  has(pr({ files: ['.claude/settings.json'], headRef: 'harness/x', body: BODY.replace('Closes #3\n\n', '') }), /\[CI-2\] .*without the "harness" label/);
  has(pr({ files: ['harness/x.mjs', 'src/a.ts'], headRef: 'harness/x', labels: ['harness'], body: BODY.replace('Closes #3\n\n', '') }), /\[CI-2\] a harness branch changes only protected paths and docs/);
  assert.deepEqual(pr({ files: ['harness/x.mjs', 'docs/adr/0006-x.md'], headRef: 'harness/x', labels: ['harness'], body: BODY.replace('Closes #3\n\n', '') }), []);
});

test('CI-3 secret files and credential-shaped added lines', () => {
  has(pr({ files: ['android/app/release.keystore'] }), /\[CI-3\] secret file/);
  has(pr({ diff: `+++ b/src/k.ts\n+const k = "${fakeSecret.google}";\n` }), /\[CI-3\] credential-shaped text in src\/k\.ts/);
  assert.deepEqual(pr({ diff: '+++ b/src/k.ts\n+const k = process.env.EXPO_PUBLIC_KEY;\n' }), []);
});

test('CI-4 the PR body follows the template', () => {
  has(pr({ body: 'Fixes stuff' }), /\[CI-4\]/);
  has(pr({ body: BODY.replace('Closes #3', 'Closes #9') }), /\[CI-4\] .*Closes #3/);
});

test('bot PRs: bot identity only, workflow files allowed, no template', () => {
  const bot = { sha: 'b'.repeat(40), email: cfg.bots.emails[1], sig: 'E', message: 'build(deps): bump x' };
  assert.deepEqual(pr({ author: 'dependabot[bot]', commits: [bot], files: ['package.json', '.github/workflows/ci.yml'], headRef: 'dependabot/npm/x', body: '' }), []);
  has(pr({ author: 'dependabot[bot]', commits: [{ ...bot, email: 'x@y.z' }], headRef: 'dependabot/npm/x', body: '' }), /\[CI-1\] .*not a known bot identity/);
  has(pr({ author: 'dependabot[bot]', commits: [bot], files: ['harness/hooks/guard-bash.mjs'], headRef: 'dependabot/npm/x', body: '' }), /\[CI-2\] bot PRs may change only workflow files/);
});
