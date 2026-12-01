#!/usr/bin/env node
// Prepare this repository (ADR-0005). Idempotent; safe to re-run. The user runs it (step 3).
//   1. git init (default branch) and the origin remote
//   2. pin the user's global identity in the repo's local config
//   3. SSH commit/tag signing with the configured key; the allowed-signers file is committed in config/
//      (public key + email only), so CI can verify signatures too
//   4. core.hooksPath -> the MAIN checkout's git-hooks dispatcher (absolute: worktrees never run their own copy)
//   5. print the GitHub settings checklist (never applied here: they are outward-facing)
// Usage: node harness/scripts/setup-repo.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, loadConfig, expandHome } from '../lib/hook-io.mjs';

const run = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryRun = (cwd, args) => { try { return run(cwd, args); } catch { return ''; } };

/** Desired local config for the repo. */
export function desiredConfig({ root, cfg, home }) {
  const name = tryRun(home, ['config', '--global', 'user.name']);
  const email = tryRun(home, ['config', '--global', 'user.email']);
  if (!name || !email) throw new Error('global git user.name and user.email must be set first');
  if (!cfg.identity.allowedEmails.includes(email)) throw new Error(`global user.email ${email} is not in config/project.json identity.allowedEmails`);
  const pubKey = expandHome(cfg.signing.publicKey, home);
  if (!fs.existsSync(pubKey)) throw new Error(`signing public key not found: ${pubKey}`);
  const allowedSigners = path.join(root, cfg.signing.allowedSigners);
  return {
    identity: { name, email },
    pubKey,
    allowedSigners,
    entries: [
      ['user.name', name],
      ['user.email', email],
      ['gpg.format', 'ssh'],
      ['user.signingkey', pubKey],
      ['commit.gpgsign', 'true'],
      ['tag.gpgsign', 'true'],
      ['gpg.ssh.allowedSignersFile', allowedSigners],
      ['core.hooksPath', path.join(root, 'harness', 'git-hooks')],
    ],
  };
}

/** Apply (or, with check=true, only report) the setup. Returns a list of actions/differences. */
export function setup({ root = ROOT, cfg, home = process.env.HOME, check = false }) {
  const actions = [];
  const main = cfg.project.defaultBranch ?? 'main';

  // Until the repo has its own .git, a git query here could answer for an enclosing repository.
  let isRepo = fs.existsSync(path.join(root, '.git'));
  if (!isRepo) {
    actions.push(`git init -b ${main}`);
    if (!check) { run(root, ['init', '-q', '-b', main]); isRepo = true; }
  }
  const origin = isRepo ? tryRun(root, ['remote', 'get-url', 'origin']) : '';
  if (!origin) {
    actions.push(`remote origin -> ${cfg.project.remote}`);
    if (!check) run(root, ['remote', 'add', 'origin', cfg.project.remote]);
  } else if (origin !== cfg.project.remote) {
    throw new Error(`origin is ${origin}, expected ${cfg.project.remote}; fix it by hand`);
  }

  const want = desiredConfig({ root, cfg, home });
  const signersLine = `${want.identity.email} namespaces="git" ${fs.readFileSync(want.pubKey, 'utf8').trim()}\n`;
  const current = fs.existsSync(want.allowedSigners) ? fs.readFileSync(want.allowedSigners, 'utf8') : '';
  if (!current.includes(signersLine.trim())) {
    actions.push(`allowed signers: add ${want.identity.email}`);
    if (!check) { fs.mkdirSync(path.dirname(want.allowedSigners), { recursive: true }); fs.appendFileSync(want.allowedSigners, signersLine); }
  }

  for (const [k, v] of want.entries) {
    const have = isRepo ? tryRun(root, ['config', '--local', '--get', k]) : '';
    if (have !== v) {
      actions.push(`${k}: "${have || '(unset)'}" -> "${v}"`);
      if (!check) run(root, ['config', '--local', k, v]);
    }
  }
  return actions;
}

export function githubChecklist(cfg) {
  const r = cfg.project.repo;
  return `GitHub settings for ${r} (outward-facing: run only after the user confirms each one)
  1. Create the public repo: gh repo create ${r} --public --description "..."
  2. Secret scanning + push protection:
     gh api -X PATCH repos/${r} -F "security_and_analysis[secret_scanning][status]=enabled" -F "security_and_analysis[secret_scanning_push_protection][status]=enabled"
  3. Merge policy (squash only, delete branches after merge):
     gh api -X PATCH repos/${r} -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false -F delete_branch_on_merge=true
  4. Label for harness-only PRs: gh label create ${cfg.harnessLabel} --repo ${r} --description "Changes the harness (protected paths)"
  5. Branch protection on ${cfg.project.defaultBranch} (after the first push, once CI has run so the check names exist):
     PR required (0 approvals: you author and merge your own PRs), required checks (harness, pr-check),
     signed commits, linear history, no force-push, no deletion
  6. Account level (web UI): vigilant mode on (Settings > SSH and GPG keys)`;
}

function main() {
  const cfg = loadConfig('project');
  const check = process.argv.includes('--check');
  try {
    const actions = setup({ cfg, check });
    process.stdout.write(actions.length ? `${check ? 'Would change' : 'Changed'}:\n${actions.map((a) => `  - ${a}`).join('\n')}\n` : 'Repo already set up.\n');
    if (!check) process.stdout.write(`\n${githubChecklist(cfg)}\n`);
  } catch (e) {
    process.stderr.write(`setup-repo: ${e.message}\n`);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
