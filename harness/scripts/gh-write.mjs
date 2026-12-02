#!/usr/bin/env node
// The only way agents write to GitHub (ADR-0005). Direct `gh` writes are denied (B3).
//
//   gh-write.mjs issue create   --title T --body-file F [--label L ...]
//   gh-write.mjs pr create      --head BRANCH --title T --body-file F [--cycle ID]
//                               (--cycle is required for item branches, including numbered docs/<N>-… and chore/<N>-…;
//                                harness/ branches and un-numbered docs/ and chore/ branches have none)
//   gh-write.mjs {issue|pr} edit    N [--title T] [--body-file F]
//   gh-write.mjs {issue|pr} comment N --body-file F
//   add --dry-run to print the gh command instead of running it.
//
// Checks:
//   G1 title, body and labels carry no AI attribution and no credentials
//   G2 the calling Claude session has its hooks active (SessionStart marker)
//   G3 pr create: WIP limit (bot PRs not counted), head is not the default branch, pre-ship (hooks path,
//      branch pushed and in sync, every commit signed by the pinned identity with a clean message,
//      P1 changed paths fit the branch, cycle evidence in the worktree green)
//   G4 pr create: the body has What / Why / How it was verified / Known differences, and "Closes #N"
//      when the branch names issue N
// Harness branches get the harness label automatically. Never merges. Exits 1 with the problems.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, loadConfig, expandHome } from '../lib/hook-io.mjs';
import { loadRules, findAttribution, findSecrets } from '../lib/patterns.mjs';
import { gitTry, checkRepoConfig, checkCommits, checkChangedFiles } from '../lib/commit-checks.mjs';
import { evidenceDir } from '../lib/cycles.mjs';

export function parseArgs(argv) {
  const [kind, action, ...rest] = argv;
  const opts = { kind, action, labels: [], dryRun: false, number: null };
  for (let k = 0; k < rest.length; k++) {
    const a = rest[k];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--title') opts.title = rest[++k];
    else if (a === '--body-file') opts.bodyFile = rest[++k];
    else if (a === '--head') opts.head = rest[++k];
    else if (a === '--cycle') opts.cycle = rest[++k];
    else if (a === '--label') opts.labels.push(rest[++k]);
    else if (/^\d+$/.test(a) && opts.number == null) opts.number = a;
    else throw new Error(`unknown argument "${a}"`);
  }
  if (!['issue', 'pr'].includes(kind)) throw new Error('first argument must be issue or pr');
  if (!['create', 'edit', 'comment'].includes(action)) throw new Error('action must be create, edit or comment');
  if (action !== 'create' && !opts.number) throw new Error(`${action} needs an issue/PR number`);
  if (action === 'create' && (!opts.title || !opts.bodyFile)) throw new Error('create needs --title and --body-file');
  if (action === 'comment' && !opts.bodyFile) throw new Error('comment needs --body-file');
  if (kind === 'pr' && action === 'create' && !opts.head) throw new Error('pr create needs --head');
  return opts;
}

/** Item branches name their issue: <type>/<N>-<slug>. Returns N or null. */
export const branchIssue = (head) => (/^[a-z]+\/(\d+)-[a-z0-9-]+$/.exec(head ?? '') ?? [])[1] ?? null;
const NO_CYCLE = (cfg) => [cfg.harnessBranchPrefix, 'docs/', 'chore/'];

/** --cycle is required for item branches and refused elsewhere. A numbered docs/ or chore/ branch
 *  (`docs/<N>-…`, from an issue) is a backlog item such as an ADR, so its evidence is checked too. */
export function checkCycleArg(cfg, head, cycle) {
  const numberedItem = /^(?:docs|chore)\/\d+-/.test(head);
  const free = !numberedItem && NO_CYCLE(cfg).some((p) => head.startsWith(p));
  if (!free && !cycle) return [`[G3] ${head} is an item branch: pass --cycle <ID> so its evidence is checked`];
  if (free && cycle) return [`[G3] ${head} is not an item branch; it has no cycle`];
  return [];
}

/** G1: problems in the public text. */
export function checkText(rules, { title = '', body = '', labels = [] }) {
  const problems = [];
  for (const [what, text] of [['title', title], ['body', body], ['labels', labels.join(' ')]]) {
    const hits = findAttribution(rules, text);
    if (hits.length) problems.push(`[G1] ${what} carries AI attribution: ${hits.map((h) => `"${h.match}"`).join(', ')}`);
    const secrets = findSecrets(text);
    if (secrets.length) problems.push(`[G1] ${what} looks like it contains a credential (${secrets.join(', ')})`);
  }
  return problems;
}

/** G2: hooks must be active in the calling Claude session (skipped for a human outside Claude). */
export function checkSessionMarker(root, sessionId) {
  if (!sessionId) return [];
  const safe = String(sessionId).replace(/[^\w.-]/g, '_');
  return fs.existsSync(path.join(root, '.claude', 'state', 'sessions', `${safe}.json`))
    ? []
    : ['[G2] hooks were not confirmed active in this session (no SessionStart marker for it)'];
}

/** G4: the PR body follows the template. */
export function checkBody(head, body) {
  const problems = [];
  for (const h of ['What', 'Why', 'How it was verified', 'Known differences']) {
    if (!new RegExp(`^#{2,3} ${h}\\s*$`, 'm').test(body)) problems.push(`[G4] the PR body has no "## ${h}" section`);
  }
  const n = branchIssue(head);
  if (n && !new RegExp(`^Closes #${n}\\b`, 'm').test(body)) problems.push(`[G4] the PR body must start a line with "Closes #${n}"`);
  return problems;
}

/** G3 evidence in the item's worktree: verify.md says PASS and review.md reports no open blocking finding. */
export function checkEvidence(worktree, cycle) {
  const dir = evidenceDir(worktree, cycle);
  const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; } };
  const problems = [];
  const verify = read('verify.md');
  if (verify == null) problems.push(`[G3] ${cycle}/verify.md is missing`);
  else if (!/^Result:\s*PASS\s*$/m.test(verify)) problems.push(`[G3] ${cycle}/verify.md does not say "Result: PASS"`);
  const review = read('review.md');
  if (review == null) problems.push(`[G3] ${cycle}/review.md is missing`);
  else if (!/^Blocking open:\s*0\s*$/m.test(review)) problems.push(`[G3] ${cycle}/review.md does not say "Blocking open: 0"`);
  return problems;
}

/** Find the worktree that has `branch` checked out. */
export function worktreeFor(repo, branch) {
  const list = gitTry(repo, ['worktree', 'list', '--porcelain']);
  let current = null;
  for (const line of list.split('\n')) {
    if (line.startsWith('worktree ')) current = line.slice(9);
    if (line === `branch refs/heads/${branch}`) return current;
  }
  return null;
}

/** G3 WIP count: open PRs that count toward the limit. Bot PRs (Dependabot and other apps) don't;
 *  a PR with missing author data counts (fail closed). */
export function wipCount(openPrs) {
  const isBot = (a) => a?.is_bot === true || /\[bot\]$|^app\//.test(a?.login ?? '');
  return openPrs.filter((pr) => !isBot(pr.author)).length;
}

/** G3 pre-ship for a PR head branch. Returns { problems, worktree }. */
export function preShip({ root, cfg, rules, head, openPrCount }) {
  const problems = [];
  const main = cfg.project.defaultBranch ?? 'main';
  if (head === main) return { problems: [`[G3] the PR head cannot be ${main}`], worktree: null };
  if (openPrCount >= cfg.wipLimit) problems.push(`[G3] WIP limit reached: ${openPrCount} open PRs (limit ${cfg.wipLimit})`);
  const hooksPath = gitTry(root, ['config', '--get', 'core.hooksPath']);
  if (hooksPath !== path.join(root, 'harness', 'git-hooks')) problems.push(`[G3] core.hooksPath is "${hooksPath || '(unset)'}" (run setup-repo)`);
  const wt = worktreeFor(root, head);
  if (!wt || path.resolve(wt) === path.resolve(root)) return { problems: [...problems, `[G3] no worktree has branch ${head} checked out`], worktree: null };
  const { problems: cfgProblems, identity } = checkRepoConfig(wt, expandHome(cfg.signing.publicKey));
  problems.push(...cfgProblems.map((p) => `[G3] ${p}`));
  const upstream = gitTry(wt, ['rev-parse', '@{u}']);
  if (!upstream) problems.push(`[G3] ${head} is not pushed (no upstream)`);
  else if (upstream !== gitTry(wt, ['rev-parse', 'HEAD'])) problems.push(`[G3] ${head} differs from its upstream (push first)`);
  problems.push(...checkCommits(wt, `origin/${main}..HEAD`, rules, identity).map((p) => `[G3] ${p}`));
  const files = gitTry(wt, ['diff', '--name-only', `origin/${main}...HEAD`]).split('\n').filter(Boolean);
  problems.push(...checkChangedFiles(files, cfg, head).map((p) => `[G3] ${p}`));
  return { problems, worktree: wt };
}

export function ghArgs(opts, repo, body) {
  const args = [opts.kind, opts.action];
  if (opts.number) args.push(opts.number);
  args.push('--repo', repo);
  if (opts.title) args.push('--title', opts.title);
  if (body != null) args.push('--body-file', '-');
  if (opts.kind === 'pr' && opts.action === 'create') args.push('--head', opts.head, '--base', opts.base ?? 'main');
  for (const l of opts.labels) args.push('--label', l);
  return args;
}

function main() {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); }
  catch (e) { process.stderr.write(`gh-write: ${e.message}\n`); process.exit(2); }

  const cfg = loadConfig('project');
  const rules = loadRules(ROOT);
  const body = opts.bodyFile ? fs.readFileSync(opts.bodyFile, 'utf8') : null;
  const problems = [
    ...checkText(rules, { title: opts.title, body: body ?? '', labels: opts.labels }),
    ...checkSessionMarker(ROOT, process.env.CLAUDE_CODE_SESSION_ID),
  ];
  if (opts.kind === 'pr' && opts.action === 'create') {
    opts.base = cfg.project.defaultBranch;
    if (opts.head.startsWith(cfg.harnessBranchPrefix) && !opts.labels.includes(cfg.harnessLabel)) opts.labels.push(cfg.harnessLabel);
    problems.push(...checkCycleArg(cfg, opts.head, opts.cycle), ...checkBody(opts.head, body ?? ''));
    const open = JSON.parse(execFileSync('gh', ['pr', 'list', '--repo', cfg.project.repo, '--state', 'open', '--json', 'number,author'], { encoding: 'utf8' }));
    const ship = preShip({ root: ROOT, cfg, rules, head: opts.head, openPrCount: wipCount(open) });
    problems.push(...ship.problems);
    if (opts.cycle && ship.worktree) problems.push(...checkEvidence(ship.worktree, opts.cycle));
  }
  if (problems.length) {
    process.stderr.write(`✖ gh-write blocked:\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
    process.exit(1);
  }
  const args = ghArgs(opts, cfg.project.repo, body);
  if (opts.dryRun) { process.stdout.write(`gh ${args.map((a) => JSON.stringify(a)).join(' ')}\n`); return; }
  process.stdout.write(execFileSync('gh', args, { encoding: 'utf8', input: body ?? undefined }));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
