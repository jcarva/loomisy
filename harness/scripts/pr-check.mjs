#!/usr/bin/env node
// Pull-request checks run in CI (ADR-0005): the server-side layer behind the local hooks.
//   CI-1 every commit is by an allowed identity, has a good SSH signature (config/allowed_signers)
//        and a clean Conventional Commit message without AI attribution (bots: bot identity only)
//   CI-2 P1 changed paths fit the branch, and a PR touching protected paths carries the harness label
//   CI-3 no secret files and no credential-shaped added lines
//   CI-4 the PR body has the template sections, and "Closes #N" when the branch names issue N
// Usage (CI): node harness/scripts/pr-check.mjs --base <sha> --head <sha> --head-ref <branch>
//             --author <login> --labels "<a,b>" --body-file <file>
import fs from 'node:fs';
import { ROOT, loadConfig } from '../lib/hook-io.mjs';
import { loadRules } from '../lib/patterns.mjs';
import { git, checkMessage, checkChangedFiles, checkDiffSecrets } from '../lib/commit-checks.mjs';
import { isProtected } from '../lib/paths.mjs';
import { checkBody } from './gh-write.mjs';

/** Pure evaluation of a PR. `commits`: [{ sha, email, sig, message }]. */
export function prProblems({ cfg, rules, files, diff, commits, labels, headRef, author, body }) {
  const problems = [];
  const bot = cfg.bots.logins.includes(author);
  // CI-1
  for (const c of commits) {
    const s = c.sha.slice(0, 8);
    if (bot) {
      if (!cfg.bots.emails.includes(c.email)) problems.push(`[CI-1] ${s}: author ${c.email} is not a known bot identity`);
      continue;
    }
    if (!cfg.identity.allowedEmails.includes(c.email)) problems.push(`[CI-1] ${s}: author ${c.email} is not an allowed identity`);
    if (c.sig !== 'G') problems.push(`[CI-1] ${s}: signature status "${c.sig}" (expected G, a good signature by a key in ${cfg.signing.allowedSigners})`);
    for (const p of checkMessage(rules, c.message)) problems.push(`[CI-1] ${s}: ${p}`);
  }
  // CI-2
  const prot = files.filter((f) => isProtected(cfg, f));
  if (bot) {
    const off = prot.filter((f) => !f.startsWith('.github/workflows/'));
    if (off.length) problems.push(`[CI-2] bot PRs may change only workflow files among protected paths; also changed: ${off.join(', ')}`);
  } else {
    problems.push(...checkChangedFiles(files, cfg, headRef).map((p) => p.replace('[P1]', '[CI-2]')));
    if (prot.length && !labels.includes(cfg.harnessLabel)) problems.push(`[CI-2] protected paths changed without the "${cfg.harnessLabel}" label`);
  }
  // CI-3
  problems.push(...checkDiffSecrets(rules, files, diff).map((p) => `[CI-3] ${p}`));
  // CI-4
  if (!bot) problems.push(...checkBody(headRef, body).map((p) => p.replace('[G4]', '[CI-4]')));
  return problems;
}

function opt(name) { const k = process.argv.indexOf(name); return k >= 0 ? process.argv[k + 1] : undefined; }

function main() {
  const cfg = loadConfig('project');
  const rules = loadRules(ROOT);
  const base = opt('--base'); const head = opt('--head');
  if (!base || !head) { process.stderr.write('pr-check: --base and --head are required\n'); process.exit(2); }
  const range = `${base}...${head}`;
  const files = git(ROOT, ['diff', '--name-only', range]).split('\n').filter(Boolean);
  const diff = git(ROOT, ['diff', '-U0', '--no-color', '--no-ext-diff', '--diff-filter=ACMR', range], { maxBuffer: 64 * 1024 * 1024 });
  const log = git(ROOT, ['-c', `gpg.ssh.allowedSignersFile=${cfg.signing.allowedSigners}`, 'log', '--format=%H%x1f%ae%x1f%G?%x1f%B%x1e', `${base}..${head}`]);
  const commits = log.split('\x1e').map((r) => r.trim()).filter(Boolean).map((r) => { const [sha, email, sig, message] = r.split('\x1f'); return { sha, email, sig, message }; });
  const bodyFile = opt('--body-file');
  const problems = prProblems({
    cfg, rules, files, diff, commits,
    labels: (opt('--labels') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    headRef: opt('--head-ref') ?? '', author: opt('--author') ?? '',
    body: bodyFile && fs.existsSync(bodyFile) ? fs.readFileSync(bodyFile, 'utf8') : '',
  });
  if (problems.length) { process.stderr.write(`✖ pr-check: ${problems.length} problem(s)\n${problems.map((p) => `  - ${p}`).join('\n')}\n`); process.exit(1); }
  process.stdout.write(`✔ pr-check: ${commits.length} commit(s), ${files.length} file(s)\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
