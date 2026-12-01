// Where a path lives (main checkout / worktree / outside), whether it is protected, and who may write it.
// One repo (ADR-0001): the main checkout mirrors the default branch; every change is made in a worktree
// under <worktreesDir>/ and lands through a PR (ADR-0004).
import path from 'node:path';
import { matchAny } from './patterns.mjs';

/**
 * Classify an absolute path.
 * - main:     inside the main checkout (not under the worktrees dir); repoRel = path in the repo
 * - worktree: inside `<root>/<worktreesDir>/<name>`; repoRel = path inside that worktree
 * - outside:  not under root
 */
export function classify(absPath, root, cfg) {
  const rel = path.relative(root, path.resolve(absPath)).split(path.sep).join('/');
  if (rel.startsWith('../') || rel === '..' || path.isAbsolute(rel)) return { area: 'outside', rel: absPath };
  const parts = rel === '' ? [] : rel.split('/');
  if (parts[0] === cfg.worktreesDir) return { area: 'worktree', rel, worktree: parts[1] ?? '', repoRel: parts.slice(2).join('/') };
  return { area: 'main', rel, repoRel: rel };
}

export const isRepoArea = (area) => area === 'main' || area === 'worktree';
export const isRuntime = (cfg, repoRel) => matchAny(cfg.runtimePaths, repoRel);
/** Protected paths (C-05): the harness itself. Git-ignored runtime state is not protected. */
export const isProtected = (cfg, repoRel) => !isRuntime(cfg, repoRel) && matchAny(cfg.protectedPaths, repoRel);
/** Worktree directory name for a branch (same rule as worktree.mjs). */
export const dirName = (branch) => branch.replace(/[^A-Za-z0-9._-]+/g, '-');
export const isHarnessWorktree = (cfg, name) => !!name && name.startsWith(dirName(cfg.harnessBranchPrefix));

/** Write scopes per subagent role, as repo-relative globs inside a worktree. `deny` wins over `allow`. */
export function roleScopes() {
  const docs = ['docs/cycles/**', 'docs/backlog/**', 'docs/adr/**', 'docs/specs/**'];
  return {
    analyst: { allow: ['docs/specs/**', 'docs/backlog/**'] },
    architect: { allow: ['docs/adr/**', 'docs/specs/**', 'docs/cycles/*/plan.md'] },
    implementer: { allow: ['**'], deny: docs },
    tester: {
      allow: [
        '**/*.test.*', '**/*.spec.*', '**/*.stories.*', '**/__tests__/**', '**/__mocks__/**',
        'e2e/**', '.maestro/**', 'test/**', 'tests/**', 'docs/cycles/*/verify.md',
      ],
    },
    reviewer: { allow: [] },
    'security-reviewer': { allow: [] },
    release: { allow: [], main: ['.claude/state/pr/*.md'] }, // PR/issue body drafts only (git-ignored)
  };
}

/**
 * May `agentType` write `absPath`? Returns { ok, rule?, why? }.
 *  W5 protected paths: never for subagents; the lead only in a harness worktree (or before the first publish).
 *  W6 main checkout: once the default branch is published, only runtime state (the lead) or a role's
 *     main-checkout scope (release drafts).
 *  W3 role scopes for subagents.
 * `published` = the default branch exists on origin (from then on, main changes only through PRs).
 */
export function canWrite(agentType, absPath, root, cfg, { published }) {
  const c = classify(absPath, root, cfg);
  if (c.area === 'outside') {
    return agentType ? { ok: false, rule: 'W3', why: `"${agentType}" may not write outside the repo` } : { ok: true };
  }
  const prot = isProtected(cfg, c.repoRel);

  if (!agentType) { // the lead
    if (c.area === 'main') {
      if (!published || isRuntime(cfg, c.repoRel)) return { ok: true };
      return { ok: false, rule: 'W6', why: `the main checkout mirrors ${cfg.project.defaultBranch}; make the change in a worktree (node harness/scripts/worktree.mjs create <branch>) and land it through a PR` };
    }
    if (prot && !isHarnessWorktree(cfg, c.worktree)) {
      return { ok: false, rule: 'W5', why: `"${c.repoRel}" is a protected harness path; change it only in a ${cfg.harnessBranchPrefix}<slug> worktree, in a harness-only PR` };
    }
    return { ok: true };
  }

  if (prot) return { ok: false, rule: 'W5', why: `"${c.repoRel}" is a protected harness path; subagents never change the harness` };
  const scope = roleScopes()[agentType];
  if (!scope) return { ok: false, rule: 'W3', why: `agent type "${agentType}" has no write scope` };
  if (c.area === 'main') {
    if (matchAny(scope.main ?? [], c.repoRel)) return { ok: true };
    return { ok: false, rule: 'W6', why: `"${agentType}" may not write in the main checkout; work in the worktree the lead named` };
  }
  if (matchAny(scope.allow, c.repoRel) && !matchAny(scope.deny ?? [], c.repoRel)) return { ok: true };
  const where = scope.allow.length ? `${scope.allow.join(', ')}${scope.deny ? ` (not ${scope.deny.join(', ')})` : ''} inside a worktree` : '(nothing; read-only role)';
  return { ok: false, rule: 'W3', why: `"${agentType}" may only write to: ${where}` };
}
