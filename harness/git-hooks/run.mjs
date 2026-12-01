#!/usr/bin/env node
// Git hooks dispatcher (ADR-0005). setup-repo sets core.hooksPath to the MAIN checkout's copy (an
// absolute path), so a worktree's edited copy of harness/ never runs. Covers manual commits too.
//   pre-commit  pinned identity + signing config; no secret files or credential-shaped lines;
//               P1 protected paths only on harness branches (and harness branches touch nothing else)
//   commit-msg  no AI attribution; Conventional Commits
//   pre-push    not the default branch (except creating it on an empty remote); no deletions; no force;
//               every pushed commit signed (G) by the pinned identity with a clean message
// After its own checks pass it runs lint-staged on pre-commit when the repo has it.
// Any internal error blocks (fail closed).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, loadConfig, expandHome } from '../lib/hook-io.mjs';
import { loadRules } from '../lib/patterns.mjs';
import { git, gitTry, checkMessage, checkRepoConfig, checkStaged, checkCommits } from '../lib/commit-checks.mjs';

const ZERO = /^0+$/;

function fail(hook, problems) {
  process.stderr.write(`\n✖ ${hook} blocked:\n${problems.map((p) => `  - ${p}`).join('\n')}\n\n`);
  process.exit(1);
}

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch { return ''; }
}

/** The repo's own checks after ours: lint-staged on pre-commit, when it is installed. */
function chain(hook, repo) {
  if (hook !== 'pre-commit') return;
  const bin = path.join(repo, 'node_modules', '.bin', 'lint-staged');
  if (!fs.existsSync(bin)) return;
  const r = spawnSync(bin, [], { cwd: repo, stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

async function main() {
  const [hook, ...args] = process.argv.slice(2);
  try {
    const repo = git(process.cwd(), ['rev-parse', '--show-toplevel']);
    const cfg = loadConfig('project');
    const rules = loadRules(ROOT);
    const keyPath = expandHome(cfg.signing.publicKey);

    if (hook === 'pre-commit') {
      const { problems } = checkRepoConfig(repo, keyPath);
      problems.push(...checkStaged(repo, rules, cfg));
      if (problems.length) fail(hook, problems);
      chain(hook, repo);
    } else if (hook === 'commit-msg') {
      const problems = checkMessage(rules, fs.readFileSync(args[0], 'utf8'));
      if (problems.length) fail(hook, problems);
    } else if (hook === 'pre-push') {
      const stdin = readStdin();
      const { problems, identity } = checkRepoConfig(repo, keyPath);
      if (!problems.length) problems.push(...pushProblems(repo, stdin, cfg, rules, identity, args[0] || 'origin'));
      if (problems.length) fail(hook, problems);
    } else {
      fail(hook ?? '(none)', [`unknown hook "${hook}"`]);
    }
  } catch (e) {
    fail(hook ?? '(none)', [`dispatcher error: ${e.message} (failing closed)`]);
  }
}

/** pre-push problems, one stdin line per ref being pushed. */
export function pushProblems(repo, stdin, cfg, rules, identity, remoteName = 'origin') {
  const problems = [];
  const main = cfg.project.defaultBranch ?? 'main';
  for (const line of stdin.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const [, localSha, remoteRef, remoteSha] = line.split(/\s+/);
    const branch = (remoteRef ?? '').replace(/^refs\/heads\//, '');
    // Bootstrap: creating the default branch on a remote that doesn't have it yet is allowed once
    // (an empty repository needs it before branch protection and PRs exist). Its commits are still
    // checked below. Agents can't do it anyway: guard-bash B2 denies pushes to the default branch.
    const creatingMainOnEmpty = branch === main && ZERO.test(remoteSha ?? '0') && !gitTry(repo, ['ls-remote', '--heads', remoteName, main]);
    if (branch === main && !creatingMainOnEmpty) { problems.push(`pushing to ${main} is not allowed (open a PR; the user merges)`); continue; }
    if (ZERO.test(localSha ?? '')) { problems.push(`deleting ${remoteRef} is not allowed`); continue; }
    if (!ZERO.test(remoteSha ?? '0')) {
      const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', remoteSha, localSha], { cwd: repo }).status === 0;
      if (!ancestor) { problems.push(`force-push to ${remoteRef} is not allowed`); continue; }
      problems.push(...checkCommits(repo, `${remoteSha}..${localSha}`, rules, identity));
    } else {
      // New remote branch: check the commits that no remote-tracking ref has yet.
      const shas = gitTry(repo, ['rev-list', localSha, '--not', '--remotes']).split('\n').filter(Boolean);
      for (const sha of shas) problems.push(...checkCommits(repo, `${sha}^!`, rules, identity));
    }
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
