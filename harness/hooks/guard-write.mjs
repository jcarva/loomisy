#!/usr/bin/env node
// PreToolUse(Write|Edit|MultiEdit|NotebookEdit) guard (ADR-0005). Rules:
//   W3 each subagent writes only inside its role scope, in a worktree (keyed on agent_type)
//   W4 no credential-shaped strings and no secret files (keystores, env files) anywhere
//   W5 protected harness paths: never for subagents; the lead only in a harness worktree
//   W6 the main checkout mirrors the default branch: no edits once it is published (runtime state aside)
// Fails closed: any internal error denies.
import { ROOT, readInput, loadConfig, deny } from '../lib/hook-io.mjs';
import { loadRules, findSecrets, isSecretFile } from '../lib/patterns.mjs';
import { classify, canWrite, isRepoArea } from '../lib/paths.mjs';
import { isPublished } from '../lib/commit-checks.mjs';

/** The text a tool call would write. */
export function writtenText(toolName, ti = {}) {
  switch (toolName) {
    case 'Write': return ti.content ?? '';
    case 'Edit': return ti.new_string ?? '';
    case 'MultiEdit': return (ti.edits ?? []).map((e) => e.new_string ?? '').join('\n');
    case 'NotebookEdit': return ti.new_source ?? '';
    default: return '';
  }
}

/** @returns {null | {rule: string, reason: string}} */
export function evaluateWrite({ toolName, toolInput, agentType, root, cfg, rules, published }) {
  const target = toolInput?.file_path ?? toolInput?.notebook_path;
  if (!target) return { rule: 'E1', reason: 'no target path in the tool input; failing closed.' };
  const where = classify(target, root, cfg);

  if (isRepoArea(where.area) && isSecretFile(rules, where.repoRel)) {
    return { rule: 'W4', reason: `"${where.repoRel}" is a secret file (env file, keystore or service credential). Secrets never go in the repo; the user manages them outside it.` };
  }
  const scope = canWrite(agentType, target, root, cfg, { published });
  if (!scope.ok) return { rule: scope.rule, reason: scope.why };

  const secrets = findSecrets(writtenText(toolName, toolInput));
  if (secrets.length) return { rule: 'W4', reason: `content looks like a credential (${secrets.join(', ')}). Secrets never go into files; use the env files the user manages.` };
  return null;
}

async function main() {
  let out;
  try {
    const input = await readInput();
    const cfg = loadConfig('project');
    const verdict = evaluateWrite({
      toolName: input.tool_name,
      toolInput: input.tool_input,
      agentType: input.agent_type,
      root: ROOT,
      cfg,
      rules: loadRules(ROOT),
      published: isPublished(ROOT, cfg),
    });
    if (verdict) out = deny(verdict.rule, verdict.reason);
  } catch (e) {
    out = deny('E0', `guard-write failed (${e.message}); failing closed. Fix the harness before continuing.`);
  }
  if (out) process.stdout.write(JSON.stringify(out));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
