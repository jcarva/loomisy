import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, checkText, checkSessionMarker, checkEvidence, checkBody, checkCycleArg, branchIssue, ghArgs, preShip, wipCount } from '../scripts/gh-write.mjs';
import { cfg, rules, fakeSecret } from './helpers.mjs';

const tmpRoot = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ghw-'));
const put = (root, rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
const BODY = 'Closes #3\n\n## What\nA camera screen.\n\n## Why\nUsers photograph each step.\n\n## How it was verified\n`npm run verify`: 42 tests.\n\n## Known differences\nNone.\n';

test('arguments: valid forms parse, invalid forms are rejected', () => {
  assert.equal(parseArgs(['issue', 'create', '--title', 't', '--body-file', 'b']).kind, 'issue');
  assert.equal(parseArgs(['pr', 'comment', '7', '--body-file', 'b']).number, '7');
  assert.equal(parseArgs(['pr', 'create', '--head', 'harness/x', '--title', 't', '--body-file', 'b']).cycle, undefined);
  assert.throws(() => parseArgs(['pr', 'merge', '7']), /action must be/);
  assert.throws(() => parseArgs(['pr', 'create', '--title', 't', '--body-file', 'b']), /--head/);
  assert.throws(() => parseArgs(['issue', 'edit', '--title', 't']), /needs an issue\/PR number/);
  assert.throws(() => parseArgs(['issue', 'create', '--title', 't', '--body-file', 'b', '--repo', 'x/y']), /unknown argument/);
});

test('G1 blocks AI attribution and secrets in title, body and labels', () => {
  assert.match(checkText(rules, { title: 'ok', body: '🤖 Generated with [Claude Code](https://claude.com/claude-code)' })[0], /\[G1\] body/);
  assert.match(checkText(rules, { title: 'ok', body: 'x\n\nCo-Authored-By: y <z@w.x>' })[0], /\[G1\] body/);
  assert.match(checkText(rules, { title: 'ok', body: '', labels: ['🤖'] })[0], /\[G1\] labels/);
  assert.match(checkText(rules, { title: 'ok', body: `token ${fakeSecret.github}` })[0], /credential/);
  assert.deepEqual(checkText(rules, { title: 'feat: camera screen (#3)', body: BODY, labels: ['enhancement'] }), []);
  assert.deepEqual(checkText(rules, { title: 'chore: tighten CLAUDE.md rules', body: 'Updates .claude/rules.' }), []);
});

test('G2 requires the SessionStart marker of the calling session (not checked for a human)', () => {
  const root = tmpRoot();
  assert.deepEqual(checkSessionMarker(root, undefined), []);
  assert.match(checkSessionMarker(root, 'abc')[0], /no SessionStart marker/);
  put(root, '.claude/state/sessions/abc.json', '{}');
  assert.deepEqual(checkSessionMarker(root, 'abc'), []);
  assert.match(checkSessionMarker(root, '../../etc/passwd')[0], /no SessionStart marker/);
});

test('G3 evidence in the item worktree: verify PASS and no open blocking findings', () => {
  const wt = tmpRoot();
  assert.equal(checkEvidence(wt, 'LM-001').length, 2);
  put(wt, 'docs/cycles/LM-001/verify.md', 'Result: FAIL\n');
  put(wt, 'docs/cycles/LM-001/review.md', 'Blocking open: 1\n');
  assert.equal(checkEvidence(wt, 'LM-001').length, 2);
  put(wt, 'docs/cycles/LM-001/verify.md', '# Verify\n\nResult: PASS\n');
  put(wt, 'docs/cycles/LM-001/review.md', '# Review\n\nBlocking open: 0\n');
  assert.deepEqual(checkEvidence(wt, 'LM-001'), []);
});

test('G3 --cycle: required for item branches (numbered docs/ and chore/ included), refused for harness and un-numbered docs and chore branches', () => {
  // numbered docs/ and chore/ branches are backlog items (ADRs, chores): the cycle and its evidence are required
  assert.match(checkCycleArg(cfg, 'docs/25-adr-paper-size', undefined)[0], /pass --cycle/);
  assert.deepEqual(checkCycleArg(cfg, 'docs/25-adr-paper-size', 'LM-009'), []);
  assert.deepEqual(checkCycleArg(cfg, 'chore/31-lint-rules', 'LM-002'), []);
  assert.match(checkCycleArg(cfg, 'chore/31-lint-rules', undefined)[0], /pass --cycle/);
  assert.match(checkCycleArg(cfg, 'docs/spec-followups', 'LM-009')[0], /has no cycle/);
  assert.match(checkCycleArg(cfg, 'harness/18-ci-app-verify', 'LM-005')[0], /has no cycle/);
  assert.match(checkCycleArg(cfg, 'feat/3-camera', undefined)[0], /pass --cycle/);
  assert.deepEqual(checkCycleArg(cfg, 'feat/3-camera', 'LM-004'), []);
  assert.deepEqual(checkCycleArg(cfg, 'harness/tighten-b9', undefined), []);
  assert.deepEqual(checkCycleArg(cfg, 'docs/capture-spec', undefined), []);
  assert.match(checkCycleArg(cfg, 'harness/x', 'LM-004')[0], /has no cycle/);
});

test('G3 pre-ship refuses the default branch, the WIP limit and a missing setup', () => {
  const root = tmpRoot();
  assert.match(preShip({ root, cfg, rules, head: 'main', openPrCount: 0 }).problems[0], /cannot be main/);
  const p = preShip({ root, cfg, rules, head: 'feat/1-x', openPrCount: cfg.wipLimit }).problems;
  assert.ok(p.some((x) => /WIP limit/.test(x)));
  assert.ok(p.some((x) => /core\.hooksPath/.test(x)));
  assert.ok(p.some((x) => /no worktree/.test(x)));
});

test('G3 WIP count: bot PRs are not counted, agent and unknown-author PRs are', () => {
  const human = { author: { login: 'someone', is_bot: false } };
  assert.equal(wipCount([human, human]), 2);
  assert.equal(wipCount([human, { author: { login: 'app/dependabot', is_bot: true } }, { author: { login: 'renovate[bot]' } }]), 1);
  assert.equal(wipCount([{ number: 7 }]), 1, 'fail closed: a PR without author data counts');
});

test('G4 the PR body follows the template; item branches close their issue', () => {
  assert.deepEqual(checkBody('feat/3-camera', BODY), []);
  assert.deepEqual(checkBody('harness/tighten', BODY.replace('Closes #3\n\n', '')), []);
  assert.match(checkBody('feat/4-other', BODY).join('\n'), /Closes #4/);
  assert.match(checkBody('feat/3-camera', BODY.replace('## Known differences\nNone.\n', '')).join('\n'), /\[G4\] .*Known differences/);
  assert.equal(branchIssue('fix/12-blank-photo'), '12');
  assert.equal(branchIssue('docs/capture-spec'), null);
});

test('gh arguments pin the repo, read the body from stdin and target the default branch; no cycle id reaches GitHub', () => {
  const opts = { ...parseArgs(['pr', 'create', '--head', 'feat/1-x', '--title', 't', '--body-file', 'b', '--cycle', 'LM-001']), base: 'main' };
  const args = ghArgs(opts, cfg.project.repo, 'body');
  assert.deepEqual(args, ['pr', 'create', '--repo', cfg.project.repo, '--title', 't', '--body-file', '-', '--head', 'feat/1-x', '--base', 'main']);
  assert.ok(!args.includes('LM-001'));
});
