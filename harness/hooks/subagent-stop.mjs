#!/usr/bin/env node
// SubagentStop hook (ADR-0005):
//   U1  book the subagent's token usage (from its transcript) to its cycle's runtime state
//   T1  a tester may not finish while its cycle's verify.md (in its worktree) has no fresh verdict
// Its cycle: the one whose worktree holds the agent's working directory (parallel cycles); else the focused cycle.
// Blocking uses {"decision":"block"} so the subagent continues; never twice in a row (stop_hook_active).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readInput, loadConfig } from '../lib/hook-io.mjs';
import { getFocus, hasState, readState, writeState, usageFromTranscript, verifyResult, cycleEvidence, cycleForDir } from '../lib/cycles.mjs';

export function evaluateStop({ input, root, cfg }) {
  const id = cycleForDir(root, cfg, input.cwd) ?? getFocus(root);
  const agent = input.agent_type;
  if (!id || !agent || !hasState(root, id)) return { id: null, record: null, block: null };
  const st = readState(root, id);
  const record = { agent, agentId: input.agent_id ?? null, perModel: usageFromTranscript(input.agent_transcript_path ?? '') };
  if (agent === 'tester' && !input.stop_hook_active) {
    const file = path.join(cycleEvidence(root, cfg, st), 'verify.md');
    let verdict = null;
    let touched = 0;
    try { verdict = verifyResult(fs.readFileSync(file, 'utf8')); touched = fs.statSync(file).mtimeMs; } catch { /* missing */ }
    if (!verdict || touched < Date.parse(st.history.at(-1).at)) {
      return { id, record, block: `[T1] record the verification for ${id} in docs/cycles/${id}/verify.md in the worktree (commands, results, counts) ending with "Result: PASS" or "Result: FAIL" before finishing. If you are blocked, write that in verify.md with "Result: FAIL".` };
    }
  }
  return { id, record, block: null };
}

async function main() {
  try {
    const input = await readInput();
    const { id, record, block } = evaluateStop({ input, root: ROOT, cfg: loadConfig('project') });
    if (record) {
      const st = readState(ROOT, id);
      writeState(ROOT, { ...st, usage: [...st.usage, { at: new Date().toISOString(), ...record }] });
    }
    if (block) process.stdout.write(JSON.stringify({ decision: 'block', reason: block }));
  } catch (e) {
    // Bookkeeping must never trap a subagent: report and let it stop.
    process.stdout.write(JSON.stringify({ systemMessage: `subagent-stop hook error: ${e.message}` }));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
