import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../scripts/cycle.mjs';
import { transition, newCycle, usageFromTranscript, setItemStatus, itemSpecGate, reviewCounts, getFocus, readState } from '../lib/cycles.mjs';
import { evaluateStop } from '../hooks/subagent-stop.mjs';
import { cfg } from './helpers.mjs';

let clock = 0;
const now = () => new Date(Date.UTC(2026, 10, 30, 9, 0) + (clock += 60_000)).toISOString();
const ITEM = '# LM-001 — Create the app\n\n- **Status:** todo\n- **Size:** M\n';
/** A fake repo root with one item worktree (and its backlog file, as branched from main). */
const tmp = (branch = 'feat/3-create-app', item = ITEM, id = 'LM-001') => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cycle-'));
  const wt = path.join(root, cfg.worktreesDir, branch.replace(/[^A-Za-z0-9._-]+/g, '-'));
  fs.mkdirSync(path.join(wt, 'docs', 'backlog'), { recursive: true });
  fs.writeFileSync(path.join(wt, 'docs', 'backlog', `${id}-create-app.md`), item);
  return { root, wt };
};
const cyc = (root, ...argv) => run(argv, { root, cfg, now });
const ev = (wt, id, f) => path.join(wt, 'docs', 'cycles', id, f);

test('transitions: the happy path and illegal jumps', () => {
  let st = newCycle({ id: 'LM-001', issue: '3', branch: 'feat/3-x', size: 'S' });
  for (const s of ['in-progress', 'verified', 'reviewed', 'in-review', 'done']) st = transition(st, s, { maxFixRounds: 2 });
  assert.equal(st.state, 'done');
  assert.throws(() => transition(newCycle({ id: 'LM-001' }), 'reviewed', { maxFixRounds: 2 }), /cannot go from planned to reviewed/);
  assert.throws(() => transition(st, 'in-progress', { maxFixRounds: 2 }), /cannot go from done/);
});

test('fix rounds: two are allowed, the third blocks for the user', () => {
  let st = transition(newCycle({ id: 'LM-001' }), 'in-progress', { maxFixRounds: 2 });
  for (let round = 1; round <= 2; round++) {
    st = transition(transition(st, 'verified', { maxFixRounds: 2 }), 'in-progress', { maxFixRounds: 2 });
    assert.equal(st.state, 'in-progress'); assert.equal(st.fixRounds, round);
  }
  st = transition(transition(st, 'verified', { maxFixRounds: 2 }), 'in-progress', { maxFixRounds: 2 });
  assert.equal(st.state, 'blocked');
  assert.match(st.history.at(-1).reason, /the user decides/);
});

test('CLI: evidence lives in the worktree, runtime state in .claude/state, and the log is generated at close', () => {
  const { root, wt } = tmp();
  assert.throws(() => cyc(root, 'start', 'LM-001', '--issue', '3', '--branch', 'feat/9-x', '--size', 'M'), /<type>\/3-<slug>/);
  assert.throws(() => cyc(root, 'start', 'LM-001', '--issue', '3', '--branch', 'feat/3-other', '--size', 'M'), /no worktree for feat\/3-other/);
  cyc(root, 'start', 'LM-001', '--issue', '3', '--branch', 'feat/3-create-app', '--size', 'M', '--title', 'Create the app');
  for (const f of ['plan.md', 'verify.md', 'review.md']) assert.ok(fs.existsSync(ev(wt, 'LM-001', f)), f);
  assert.ok(!fs.existsSync(ev(wt, 'LM-001', 'state.json')), 'runtime state is not in the worktree');
  assert.ok(fs.existsSync(path.join(root, '.claude', 'state', 'cycles', 'LM-001.json')));
  assert.equal(getFocus(root), 'LM-001');
  assert.match(fs.readFileSync(ev(wt, 'LM-001', 'plan.md'), 'utf8'), /## CI concurrency and ordering\n/);
  assert.match(fs.readFileSync(path.join(wt, 'docs', 'backlog', 'LM-001-create-app.md'), 'utf8'), /- \*\*Status:\*\* in progress \(#3\)/);
  assert.equal(cyc(root, 'path', 'LM-001'), path.join(wt, 'docs', 'cycles', 'LM-001'));

  cyc(root, 'move', 'LM-001', 'in-progress');
  cyc(root, 'verify', 'LM-001'); // template says FAIL: first attempt failed
  assert.throws(() => cyc(root, 'move', 'LM-001', 'verified'), /Result: PASS/);
  fs.writeFileSync(ev(wt, 'LM-001', 'verify.md'), '# Verification\n\ntypecheck ok, 12 tests\n\nResult: PASS\n');
  cyc(root, 'verify', 'LM-001');
  cyc(root, 'move', 'LM-001', 'verified');
  fs.writeFileSync(ev(wt, 'LM-001', 'review.md'), 'Blocking found: 1\nBlocking fixed: 0\nBlocking waived: 0\nBlocking open: 1\nNon-blocking: 2\n');
  assert.throws(() => cyc(root, 'move', 'LM-001', 'reviewed'), /Blocking open: 0/);
  fs.writeFileSync(ev(wt, 'LM-001', 'review.md'), 'Blocking found: 1\nBlocking fixed: 1\nBlocking waived: 0\nBlocking open: 0\nNon-blocking: 2\n');
  cyc(root, 'move', 'LM-001', 'reviewed');
  cyc(root, 'move', 'LM-001', 'in-review', '--pr', '4');
  assert.equal(readState(root, 'LM-001').pr, '4');

  // After the merge: a records worktree branched from main holds the merged evidence.
  const rec = path.join(root, cfg.worktreesDir, 'chore-record-cycles');
  fs.cpSync(wt, rec, { recursive: true });
  assert.throws(() => cyc(root, 'close', 'LM-001', '--pr', '4', '--ci-first-try', 'yes'), /--dir/);
  cyc(root, 'close', 'LM-001', '--pr', '4', '--ci-first-try', 'yes', '--dir', rec);
  const summary = JSON.parse(fs.readFileSync(ev(rec, 'LM-001', 'state.json'), 'utf8'));
  assert.equal(summary.verifyFirstTry, 'FAIL');
  assert.deepEqual(summary.findings, { found: 1, fixed: 1, waived: 0, open: 0, nonBlocking: 2 });
  const log = fs.readFileSync(path.join(rec, 'docs', 'cycle-log.md'), 'utf8');
  assert.match(log, /do not edit by hand/);
  assert.match(log, /\| LM-001 \| #3 \/ PR #4 \| M \| — \| \d+ min \| no \| yes \| 1\/2 \(1 fixed, 0 waived\) \| 0 \| 0 \| 0 \|/);
  assert.match(fs.readFileSync(path.join(rec, 'docs', 'backlog', 'LM-001-create-app.md'), 'utf8'), /- \*\*Status:\*\* done \(#3, PR #4\)/);
  assert.equal(readState(root, 'LM-001').state, 'done');
  assert.throws(() => cyc(root, 'start', 'LM-001', '--issue', '3', '--branch', 'feat/3-create-app', '--size', 'S'), /already started/);
  assert.throws(() => cyc(root, 'show', 'CS-001'), /invalid cycle id/);
  assert.match(cyc(root, 'log', '--dir', rec), /^1 rows/);
});

test('start refuses harness branches: harness changes are not product cycles', () => {
  const { root } = tmp('harness/3-x');
  assert.throws(() => cyc(root, 'start', 'LM-001', '--issue', '3', '--branch', 'harness/3-x', '--size', 'S'), /harness-only PR/);
});

test('backlog item files: status and spec gate', () => {
  assert.throws(() => setItemStatus('# LM-001\n- **Size:** S\n', 'done'), /no "- \*\*Status:\*\*"/);
  assert.equal(setItemStatus(ITEM, 'done'), ITEM.replace('todo', 'done'));
  assert.equal(itemSpecGate(ITEM), null);
  assert.equal(itemSpecGate(`${ITEM}- **Spec gate:** capture.md\n`), 'capture.md');
  assert.deepEqual(reviewCounts('Blocking found: 2\nBlocking fixed: 1\nBlocking waived: 1\nBlocking open: 0\nNon-blocking: 3\n'), { found: 2, fixed: 1, waived: 1, open: 0, nonBlocking: 3 });
});

test('start: an item with a spec gate is refused; without the gate it starts', () => {
  const { root, wt } = tmp('feat/3-x', `${ITEM}- **Spec gate:** \`capture.md\`\n`);
  assert.throws(() => cyc(root, 'start', 'LM-001', '--issue', '3', '--branch', 'feat/3-x', '--size', 'M'), /not ready: spec gate "`capture.md`"/);
  fs.writeFileSync(path.join(wt, 'docs', 'backlog', 'LM-001-create-app.md'), ITEM);
  cyc(root, 'start', 'LM-001', '--issue', '3', '--branch', 'feat/3-x', '--size', 'M');
  assert.equal(readState(root, 'LM-001').state, 'planned');
});

test('usage: tokens are summed per model, streamed duplicates counted once', () => {
  const { root } = tmp();
  const t = path.join(root, 't.jsonl');
  const a = (id, model, i, o) => JSON.stringify({ type: 'assistant', message: { id, model, usage: { input_tokens: i, output_tokens: o, cache_read_input_tokens: 5, cache_creation_input_tokens: 1 } } });
  fs.writeFileSync(t, [a('m1', 'm-x', 10, 20), a('m1', 'm-x', 10, 20), a('m2', 'm-x', 1, 2), '{"type":"user"}', 'not json'].join('\n'));
  assert.deepEqual(usageFromTranscript(t), { 'm-x': { input: 11, output: 22, cacheRead: 10, cacheWrite: 2 } });
  assert.deepEqual(usageFromTranscript(path.join(root, 'missing.jsonl')), {});
});

test('T1 and U1: a tester must leave a fresh verdict in the worktree; every agent\'s usage is booked', () => {
  const { root, wt } = tmp('feat/5-x', ITEM.replace('LM-001', 'LM-002'), 'LM-002');
  cyc(root, 'start', 'LM-002', '--issue', '5', '--branch', 'feat/5-x', '--size', 'S');
  cyc(root, 'move', 'LM-002', 'in-progress');
  fs.utimesSync(ev(wt, 'LM-002', 'verify.md'), new Date(0), new Date(0)); // template verdict predates the last transition
  assert.match(evaluateStop({ input: { agent_type: 'tester' }, root, cfg }).block, /\[T1\]/);
  assert.equal(evaluateStop({ input: { agent_type: 'tester', stop_hook_active: true }, root, cfg }).block, null, 'never blocks twice');
  assert.equal(evaluateStop({ input: { agent_type: 'implementer' }, root, cfg }).block, null);
  fs.writeFileSync(ev(wt, 'LM-002', 'verify.md'), 'Result: PASS\n');
  const r = evaluateStop({ input: { agent_type: 'tester', agent_id: 'a1' }, root, cfg });
  assert.equal(r.block, null);
  assert.equal(r.record.agent, 'tester');
  assert.equal(r.record.agentId, 'a1');
  assert.deepEqual(r.record.perModel, {});
});

test('T1 with parallel cycles: the tester\'s working directory names its cycle; the focus is only the fallback', () => {
  const { root, wt: wtA } = tmp('feat/5-a', ITEM.replace('LM-001', 'LM-002'), 'LM-002');
  const wtB = path.join(root, cfg.worktreesDir, 'feat-6-b');
  fs.mkdirSync(path.join(wtB, 'docs', 'backlog'), { recursive: true });
  fs.writeFileSync(path.join(wtB, 'docs', 'backlog', 'LM-003-create-app.md'), ITEM.replace('LM-001', 'LM-003'));
  cyc(root, 'start', 'LM-002', '--issue', '5', '--branch', 'feat/5-a', '--size', 'S');
  cyc(root, 'start', 'LM-003', '--issue', '6', '--branch', 'feat/6-b', '--size', 'S');
  for (const id of ['LM-002', 'LM-003']) cyc(root, 'move', id, 'in-progress');
  fs.utimesSync(ev(wtA, 'LM-002', 'verify.md'), new Date(0), new Date(0));   // A: no fresh verdict
  fs.writeFileSync(ev(wtB, 'LM-003', 'verify.md'), 'Result: PASS\n');           // B: fresh verdict
  cyc(root, 'focus', 'LM-002');                                                  // the global focus is A
  // blocked: a tester working in A's worktree without a verdict
  const a = evaluateStop({ input: { agent_type: 'tester', cwd: path.join(wtA, 'src') }, root, cfg });
  assert.equal(a.id, 'LM-002');
  assert.match(a.block, /\[T1\] record the verification for LM-002/);
  // allowed: a tester working in B's worktree is judged on B, not on the focused A
  const b = evaluateStop({ input: { agent_type: 'tester', cwd: wtB }, root, cfg });
  assert.equal(b.id, 'LM-003');
  assert.equal(b.block, null);
  // fallback: a working directory outside every worktree uses the focus
  assert.equal(evaluateStop({ input: { agent_type: 'tester', cwd: root }, root, cfg }).id, 'LM-002');
});
