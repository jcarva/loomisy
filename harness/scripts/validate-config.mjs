#!/usr/bin/env node
// Validates the harness's own configuration (ADR-0005). Exit 1 with a list of problems.
//   V1 agents: frontmatter (name = file, description, tools, known model), no per-agent hooks
//      (they don't run), and every agent has a write scope (W3) and a command role (B8)
//   V2 skills: frontmatter (name = folder, description), name not reserved by a built-in command
//   V3 settings.json: valid; attribution empty; every hook command runs an existing file under harness/hooks/
//   V5 every rule ID declared in a harness file's header comment is exercised by a test
//   V6 config files parse and have the required keys
//   V7 internal markdown links resolve (docs/, README.md, CLAUDE.md, .claude/)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/hook-io.mjs';
import { roleScopes } from '../lib/paths.mjs';
import { ROLE_COMMANDS } from '../hooks/guard-bash.mjs';

const MODELS = new Set(['opus', 'sonnet', 'haiku', 'inherit']);
// Built-in or bundled command names seen in this Claude Code install: a skill with one of these names doesn't load.
const RESERVED = new Set(['ship', 'steward', 'init', 'help', 'clear', 'compact', 'config', 'model', 'memory', 'agents', 'hooks', 'permissions', 'plugin', 'status', 'cost', 'doctor', 'login', 'logout', 'loop', 'schedule', 'run', 'simplify', 'code-review', 'security-review', 'artifacts', 'passes']);

export function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return null;
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}

const walk = (dir, filter = () => true) => {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return ['node_modules', '.git'].includes(e.name) ? [] : walk(p, filter);
    return filter(p) ? [p] : [];
  });
};

export function validate(root = ROOT) {
  const problems = [];
  const rel = (p) => path.relative(root, p);
  let cfg;
  // V6
  try {
    cfg = JSON.parse(fs.readFileSync(path.join(root, 'config', 'project.json'), 'utf8'));
    for (const k of ['project', 'worktreesDir', 'protectedPaths', 'runtimePaths', 'harnessBranchPrefix', 'harnessLabel', 'wipLimit', 'maxFixRounds', 'verifyCommand', 'idPrefix', 'identity', 'signing', 'bots']) if (!(k in cfg)) problems.push(`[V6] config/project.json: missing "${k}"`);
    for (const k of ['repo', 'remote', 'defaultBranch', 'name']) if (!cfg.project?.[k]) problems.push(`[V6] config/project.json: missing project.${k}`);
    for (const p of ['CLAUDE.md', '.claude/**', 'harness/**', 'config/**', '.github/**']) if (!(cfg.protectedPaths ?? []).includes(p)) problems.push(`[V6] config/project.json: protectedPaths must include "${p}"`);
    if ('ghReads' in cfg && !(Array.isArray(cfg.ghReads?.repos) && cfg.ghReads.repos.every((r) => typeof r === 'string' && /^[\w.-]+\/(?:[\w.-]+|\*)$/.test(r)))) {
      problems.push('[V6] config/project.json: ghReads.repos must be a list of "owner/repo" or "owner/*"');
    }
    const guard = JSON.parse(fs.readFileSync(path.join(root, 'config', 'guard.json'), 'utf8'));
    for (const k of ['attribution', 'secretFiles']) if (!Array.isArray(guard[k]) || !guard[k].length) problems.push(`[V6] guard.json: "${k}" must be a non-empty list`);
    for (const src of guard.attribution ?? []) { try { new RegExp(src, 'imu'); } catch (e) { problems.push(`[V6] guard.json: invalid pattern ${src} (${e.message})`); } }
  } catch (e) { problems.push(`[V6] config: ${e.message}`); return problems; }

  // V1
  const scopes = roleScopes();
  for (const f of walk(path.join(root, '.claude', 'agents'), (p) => p.endsWith('.md'))) {
    const fm = frontmatter(fs.readFileSync(f, 'utf8'));
    const name = path.basename(f, '.md');
    if (!fm) { problems.push(`[V1] ${rel(f)}: no frontmatter`); continue; }
    if (fm.name !== name) problems.push(`[V1] ${rel(f)}: name "${fm.name}" must equal the file name`);
    if (!fm.description) problems.push(`[V1] ${rel(f)}: missing description`);
    if (!fm.tools) problems.push(`[V1] ${rel(f)}: missing tools`);
    if (!MODELS.has(fm.model)) problems.push(`[V1] ${rel(f)}: model "${fm.model}" is not one of ${[...MODELS].join(', ')}`);
    if ('hooks' in fm) problems.push(`[V1] ${rel(f)}: per-agent hooks don't run (ADR-0001); use global hooks keyed on agent_type`);
    if (!(name in scopes)) problems.push(`[V1] ${rel(f)}: no write scope for "${name}" in harness/lib/paths.mjs (W3)`);
    if (!(name in ROLE_COMMANDS)) problems.push(`[V1] ${rel(f)}: no command role for "${name}" in guard-bash.mjs (B8)`);
  }
  // V2
  for (const f of walk(path.join(root, '.claude', 'skills'), (p) => path.basename(p) === 'SKILL.md')) {
    const fm = frontmatter(fs.readFileSync(f, 'utf8'));
    const name = path.basename(path.dirname(f));
    if (!fm) { problems.push(`[V2] ${rel(f)}: no frontmatter`); continue; }
    if (fm.name !== name) problems.push(`[V2] ${rel(f)}: name "${fm.name}" must equal the folder name`);
    if (!fm.description) problems.push(`[V2] ${rel(f)}: missing description`);
    if (RESERVED.has(name)) problems.push(`[V2] ${rel(f)}: "${name}" clashes with a built-in command and won't load; rename it`);
  }
  // V3
  try {
    const s = JSON.parse(fs.readFileSync(path.join(root, '.claude', 'settings.json'), 'utf8'));
    if (s.attribution?.commit !== '' || s.attribution?.pr !== '') problems.push('[V3] settings.json: attribution.commit and attribution.pr must be empty strings');
    for (const [event, groups] of Object.entries(s.hooks ?? {})) {
      for (const g of groups) for (const h of g.hooks ?? []) {
        const m = /"\$CLAUDE_PROJECT_DIR"\/(\S+)/.exec(h.command ?? '');
        if (!m) problems.push(`[V3] settings.json: ${event} hook command must use "$CLAUDE_PROJECT_DIR"/<path>`);
        else if (!m[1].startsWith('harness/hooks/')) problems.push(`[V3] settings.json: ${event} hook must run a file under harness/hooks/, not ${m[1]}`);
        else if (!fs.existsSync(path.join(root, m[1]))) problems.push(`[V3] settings.json: ${event} hook file missing: ${m[1]}`);
      }
    }
  } catch (e) { problems.push(`[V3] settings.json: ${e.message}`); }
  // V5
  const sources = walk(path.join(root, 'harness'), (p) => p.endsWith('.mjs') && !p.includes(`${path.sep}test${path.sep}`));
  const declared = new Set();
  for (const f of sources) {
    const header = fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n');
    for (const m of header.matchAll(/^\/\/\s+([A-Z]{1,2}-?\d+)\b/gm)) declared.add(m[1]);
  }
  const tests = walk(path.join(root, 'harness', 'test'), (p) => p.endsWith('.test.mjs')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const id of [...declared].sort()) if (!new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(tests)) problems.push(`[V5] rule ${id} is declared in a guard but no test names it`);
  // V7
  const docs = [
    ...walk(path.join(root, 'docs'), (p) => p.endsWith('.md')),
    path.join(root, 'README.md'), path.join(root, 'CLAUDE.md'),
    ...walk(path.join(root, '.claude'), (p) => p.endsWith('.md')),
  ].filter((p) => fs.existsSync(p));
  for (const f of docs) {
    const text = fs.readFileSync(f, 'utf8').replace(/```[\s\S]*?```/g, '').replace(/(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g, '');
    for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1];
      if (/^(?:[a-z]+:|#)/i.test(target)) continue;
      const file = target.split('#')[0];
      if (!fs.existsSync(path.resolve(path.dirname(f), file))) problems.push(`[V7] ${rel(f)}: broken link ${target}`);
    }
  }
  return { problems, counts: { declaredRules: declared.size, agents: walk(path.join(root, '.claude', 'agents')).length, docs: docs.length } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { problems, counts } = validate();
  if (problems.length) { process.stderr.write(`✖ validate-config: ${problems.length} problem(s)\n${problems.map((p) => `  - ${p}`).join('\n')}\n`); process.exit(1); }
  process.stdout.write(`✔ validate-config: ${counts.agents} agents, ${counts.declaredRules} rule IDs covered by tests, ${counts.docs} docs with valid links\n`);
}
