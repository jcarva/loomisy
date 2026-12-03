// Cycle state (ADR-0004). Two places:
// - runtime state (state machine, history, fix rounds, verify attempts, token usage) in the main
//   checkout's git-ignored .claude/state/cycles/<ID>.json, so bookkeeping never dirties a worktree;
// - evidence (plan.md, verify.md, review.md) in the item's worktree, docs/cycles/<ID>/, shipped in its PR.
// At close, a summary state.json and the regenerated cycle log go into a records worktree.
import fs from 'node:fs';
import path from 'node:path';
import { dirName } from './paths.mjs';

export const STATES = ['todo', 'planned', 'in-progress', 'verified', 'reviewed', 'in-review', 'done', 'blocked'];

// Allowed transitions. Going back to in-progress from verified/reviewed/in-review is a fix round.
const NEXT = {
  todo: ['planned', 'blocked'],
  planned: ['in-progress', 'blocked'],
  'in-progress': ['verified', 'blocked'],
  verified: ['reviewed', 'in-progress', 'blocked'],
  reviewed: ['in-review', 'in-progress', 'blocked'],
  'in-review': ['done', 'in-progress', 'blocked'],
  blocked: ['planned', 'in-progress'],
  done: [],
};

const stateDir = (root) => path.join(root, '.claude', 'state', 'cycles');
const statePath = (root, id) => path.join(stateDir(root), `${id}.json`);
const focusPath = (root) => path.join(root, '.claude', 'state', 'focus-cycle');

export const worktreeDir = (root, cfg, branch) => path.join(root, cfg.worktreesDir, dirName(branch));

/** The cycle whose worktree contains `dir` (parallel cycles: an agent's working directory names its cycle), or null. */
export function cycleForDir(root, cfg, dir) {
  if (!dir) return null;
  const abs = path.resolve(dir);
  for (const id of listStates(root)) {
    let st;
    try { st = readState(root, id); } catch { continue; }
    if (!st.branch) continue;
    const rel = path.relative(worktreeDir(root, cfg, st.branch), abs);
    if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) return id;
  }
  return null;
}
/** Evidence folder for a cycle inside `dir` (a worktree; defaults to the cycle's own). */
export const evidenceDir = (dir, id) => path.join(dir, 'docs', 'cycles', id);
export const cycleEvidence = (root, cfg, st) => evidenceDir(worktreeDir(root, cfg, st.branch), st.id);

export function validId(cfg, id) {
  return new RegExp(`^${cfg.idPrefix}-\\d{3}$`).test(id ?? '');
}

export const hasState = (root, id) => fs.existsSync(statePath(root, id));
export function readState(root, id) {
  return JSON.parse(fs.readFileSync(statePath(root, id), 'utf8'));
}
export function writeState(root, st) {
  fs.mkdirSync(stateDir(root), { recursive: true });
  fs.writeFileSync(statePath(root, st.id), JSON.stringify(st, null, 2) + '\n');
}
export const listStates = (root) => (fs.existsSync(stateDir(root)) ? fs.readdirSync(stateDir(root)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort() : []);

/** Apply a transition. Returns the new state object (input is not mutated). */
export function transition(st, to, { maxFixRounds, now = new Date().toISOString(), reason } = {}) {
  if (!STATES.includes(to)) throw new Error(`unknown state "${to}"`);
  if (!NEXT[st.state].includes(to)) throw new Error(`cannot go from ${st.state} to ${to}`);
  const next = { ...st, history: [...st.history, { at: now, from: st.state, to, ...(reason ? { reason } : {}) }] };
  if (to === 'in-progress' && ['verified', 'reviewed', 'in-review'].includes(st.state)) {
    next.fixRounds = st.fixRounds + 1;
    if (next.fixRounds > maxFixRounds) {
      next.state = 'blocked';
      next.history.at(-1).to = 'blocked';
      next.history.at(-1).reason = `fix round ${next.fixRounds} exceeds the limit of ${maxFixRounds}: the user decides (fix, waive or drop)`;
      return next;
    }
  }
  next.state = to;
  return next;
}

export function newCycle({ id, issue, branch, size, title, now = new Date().toISOString() }) {
  return { id, title, issue, branch, size, state: 'planned', fixRounds: 0, verifyAttempts: [], usage: [], started: now, history: [{ at: now, from: 'todo', to: 'planned' }] };
}

/** Evidence templates. The machine-checked lines are fixed: keep them verbatim. */
export const TEMPLATES = {
  'plan.md': (st) => `# Plan: ${st.id} ${st.title ?? ''}\n\n- Issue: #${st.issue} · Branch: \`${st.branch}\` · Size: ${st.size}\n\n## Scope\n\n## Approach\n\n## Files\n\n## Risks\n\n## CI concurrency and ordering\n\nOnly when a workflow changes: which runs share a concurrency group, what a newly queued run cancels, and why the outcome still ends on the current head of the default branch. Otherwise: not applicable.\n\n## Test plan\n`,
  'verify.md': (st) => `# Verification: ${st.id}\n\n<!-- tester: commands, results and counts per attempt; the last line is the verdict -->\n\nResult: FAIL\n`,
  'review.md': (st) => `# Review: ${st.id}\n\n<!-- lead: findings from reviewer and security-reviewer, how each blocking one was verified, fixes, waivers -->\n\n## Findings\n\n## Summary\nBlocking found: 0\nBlocking fixed: 0\nBlocking waived: 0\nBlocking open: 0\nNon-blocking: 0\n`,
};

/** Numbers from review.md's summary lines. */
export function reviewCounts(text) {
  const n = (k) => Number((new RegExp(`^${k}:\\s*(\\d+)\\s*$`, 'm').exec(text) ?? [])[1] ?? NaN);
  return { found: n('Blocking found'), fixed: n('Blocking fixed'), waived: n('Blocking waived'), open: n('Blocking open'), nonBlocking: n('Non-blocking') };
}

export function verifyResult(text) {
  return /^Result:\s*PASS\s*$/m.test(text) ? 'PASS' : /^Result:\s*FAIL\s*$/m.test(text) ? 'FAIL' : null;
}

export const setFocus = (root, id) => { fs.mkdirSync(path.dirname(focusPath(root)), { recursive: true }); fs.writeFileSync(focusPath(root), `${id}\n`); };
export const getFocus = (root) => { try { return fs.readFileSync(focusPath(root), 'utf8').trim() || null; } catch { return null; } };

/** Sum token usage per model from a Claude Code JSONL transcript. */
export function usageFromTranscript(file) {
  const perModel = {};
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return perModel; }
  const seen = new Set();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let rec; try { rec = JSON.parse(line); } catch { continue; }
    const msg = rec.message;
    if (rec.type !== 'assistant' || !msg?.usage) continue;
    if (msg.id && seen.has(msg.id)) continue; // streamed messages repeat their id
    if (msg.id) seen.add(msg.id);
    const m = (perModel[msg.model ?? 'unknown'] ??= { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
    m.input += msg.usage.input_tokens ?? 0;
    m.output += msg.usage.output_tokens ?? 0;
    m.cacheRead += msg.usage.cache_read_input_tokens ?? 0;
    m.cacheWrite += msg.usage.cache_creation_input_tokens ?? 0;
  }
  return perModel;
}

// Backlog: one file per item, docs/backlog/<ID>-<slug>.md, with "- **Status:**" and an optional
// "- **Spec gate:**" line (ADR-0004).

/** Path of an item's backlog file inside `dir`, or null. */
export function backlogFile(dir, id) {
  const d = path.join(dir, 'docs', 'backlog');
  if (!fs.existsSync(d)) return null;
  const f = fs.readdirSync(d).find((n) => n === `${id}.md` || n.startsWith(`${id}-`));
  return f ? path.join(d, f) : null;
}

/** The `- **Spec gate:** x` value of an item file, or null. */
export function itemSpecGate(text) {
  const g = /^- \*\*Spec gate:\*\* (.+)$/m.exec(text);
  return g ? g[1].trim() : null;
}

/** Set the `- **Status:** x` line of an item file. Returns the new text. */
export function setItemStatus(text, status) {
  if (!/^- \*\*Status:\*\* .*$/m.test(text)) throw new Error('the backlog item has no "- **Status:**" line');
  return text.replace(/^- \*\*Status:\*\* .*$/m, `- **Status:** ${status}`);
}
