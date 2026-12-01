#!/usr/bin/env node
// SessionStart hook (ADR-0005).
//   S0  write the per-session hooks-active marker .claude/state/sessions/<id>.json (gh-write needs it)
//   S1  the session must be launched from the repo root's main checkout, never a worktree (C-02)
//   S2  the repo's core.hooksPath must point to the main checkout's git-hooks dispatcher
//   S3  the signing key should be loaded in ssh-agent
// It only reports: a SessionStart hook cannot block a session.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, readInput, loadConfig, sessionContext, expandHome } from '../lib/hook-io.mjs';

const run = (cmd, args) => {
  try {
    return { ok: true, out: execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() };
  } catch (e) {
    return { ok: false, out: (e.stdout ?? '').toString().trim() };
  }
};

/** Pure evaluation, so it can be tested. `probe` supplies the environment facts. */
export function evaluate({ input, root, config, probe }) {
  const ok = [];
  const warn = [];
  const worktrees = path.join(root, config.worktreesDir);

  // S1: launch directory
  const cwd = path.resolve(input.cwd ?? root);
  if (cwd === worktrees || cwd.startsWith(worktrees + path.sep)) {
    warn.push(`[S1] Session launched inside a worktree (${path.relative(root, cwd)}). Hooks and guards run from the main checkout: quit and relaunch from ${root}.`);
  } else if (cwd !== root) {
    warn.push(`[S1] Session cwd is ${cwd}, not the repo root ${root}. Relaunch from the repo root.`);
  } else {
    ok.push('[S1] launched from the repo root');
  }

  // S2: git hooks path
  if (!probe.repoIsRepo) {
    ok.push('[S2] repo not initialised yet (run setup-repo)');
  } else {
    const expected = path.join(root, 'harness', 'git-hooks');
    if (probe.repoHooksPath === expected) ok.push('[S2] git hooks dispatcher active');
    else warn.push(`[S2] core.hooksPath is "${probe.repoHooksPath || '(unset)'}", expected ${expected}. Run setup-repo before any commit.`);
  }

  // S3: signing key in ssh-agent
  if (!probe.signingFingerprint) {
    warn.push(`[S3] signing public key not found (${config.signing.publicKey}).`);
  } else if (probe.agentFingerprints.includes(probe.signingFingerprint)) {
    ok.push('[S3] signing key loaded in ssh-agent');
  } else {
    warn.push('[S3] signing key not loaded in ssh-agent. If it has a passphrase, commits will fail to sign: run ssh-add first.');
  }

  return { ok, warn };
}

function probeEnvironment(root, config) {
  const repoIsRepo = fs.existsSync(path.join(root, '.git'));
  const hooksPath = repoIsRepo ? run('git', ['-C', root, 'config', '--get', 'core.hooksPath']).out : '';
  const pub = expandHome(config.signing.publicKey);
  const fp = (line) => line.split(/\s+/)[1] ?? '';
  const signing = fs.existsSync(pub) ? run('ssh-keygen', ['-lf', pub]) : { ok: false, out: '' };
  const agent = run('ssh-add', ['-l']);
  return {
    repoIsRepo,
    repoHooksPath: hooksPath,
    signingFingerprint: signing.ok ? fp(signing.out) : '',
    agentFingerprints: agent.ok ? agent.out.split('\n').map(fp) : [],
  };
}

async function main() {
  const input = await readInput();
  const config = loadConfig('project');

  // S0: marker proving that hooks run in this session
  // One marker per session, so concurrent sessions don't overwrite each other.
  const stateDir = path.join(ROOT, '.claude', 'state', 'sessions');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(
    path.join(stateDir, `${String(input.session_id ?? 'unknown').replace(/[^\w.-]/g, '_')}.json`),
    JSON.stringify({ session_id: input.session_id ?? null, source: input.source ?? null, at: new Date().toISOString() }) + '\n',
  );

  const { ok, warn } = evaluate({ input, root: ROOT, config, probe: probeEnvironment(ROOT, config) });
  const lines = ['Harness session checks:', '[S0] hooks active (marker written)', ...ok, ...warn];
  process.stdout.write(JSON.stringify(sessionContext(lines, warn.length ? `Harness: ${warn.join(' | ')}` : undefined)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    process.stdout.write(JSON.stringify(sessionContext([`[S0] session-start hook failed: ${e.message}`], `Harness: session-start hook failed: ${e.message}`)));
  });
}
