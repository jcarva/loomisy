// Shared I/O helpers for Claude Code hooks (generic; no product names).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Builder root: the directory that holds `harness/`. */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Read all of stdin and parse it as JSON. An empty input gives {}. */
export async function readInput(stream = process.stdin) {
  let data = '';
  for await (const chunk of stream) data += chunk;
  return data.trim() ? JSON.parse(data) : {};
}

/** Load a JSON config file from `config/`. Throws if missing or invalid (callers fail closed). */
export function loadConfig(name, root = ROOT) {
  return JSON.parse(fs.readFileSync(path.join(root, 'config', `${name}.json`), 'utf8'));
}

/** PreToolUse deny decision in the documented JSON contract. */
export function deny(ruleId, reason) {
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `[${ruleId}] ${reason}`,
    },
  };
}

/** SessionStart output: context for the model, plus an optional message shown to the user. */
export function sessionContext(lines, userMessage) {
  const out = {
    hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: lines.join('\n') },
  };
  if (userMessage) out.systemMessage = userMessage;
  return out;
}

/** Expand a leading `~/` with the given home directory. */
export function expandHome(p, home = process.env.HOME ?? '') {
  return p.startsWith('~/') ? path.join(home, p.slice(2)) : p;
}
