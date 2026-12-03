#!/usr/bin/env node
// PreToolUse(Bash) guard (ADR-0005). Rules:
//   B1 no AI attribution in commit/tag messages (-m, --message, -F, heredoc, --trailer)
//   B2 no push to the default branch, --all/--mirror, or remote deletion; no force-push anywhere
//   B3 no direct GitHub writes through gh (only harness/scripts/gh-write.mjs)
//   B4 no hook or signing bypass (--no-verify, -n, hooksPath/gpgsign overrides, GIT_CONFIG_* env,
//      identity/signing config changes in the repo)
//   B5 no reading or writing secret files through the shell (env files, keystores, service credentials)
//   B8 per-role command allowlists for subagents (keyed on agent_type; the lead is unrestricted)
//   B9 subagents never write protected harness paths or the main checkout through the shell
//   B10 no outward-facing EAS commands (store submit, OTA update, production build, credentials)
// Fails closed: any internal error denies.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT, readInput, loadConfig, deny } from '../lib/hook-io.mjs';
import { loadRules, findAttribution } from '../lib/patterns.mjs';
import { classify, isRepoArea, isProtected, isRuntime } from '../lib/paths.mjs';
import { splitCommand, commandOf, parseGit, base } from '../lib/shell.mjs';

const SECRET_FILE = /(?:^|[\s'"=/<>])(?:\.env(?!\.example\b)(?:\.[\w.-]+)?|[\w.-]+\.(?:jks|keystore|p8|p12|mobileprovision)|google-services\.json|GoogleService-Info\.plist|credentials\.json|service-account[\w.-]*\.json)(?=$|[\s'";|&)<>])/i;
const EAS = /\b(?:eas|eas-cli)\b/;
const EAS_OUTWARD = [
  /\beas(?:-cli)?\s+(?:submit|update|credentials|secret:\w+|env:(?:create|update|delete|push)|project:delete|branch:(?:create|delete|rename)|channel:(?:create|edit|delete|rollout)|workflow:run|webhook:\w+|device:delete)\b/,
  /\beas(?:-cli)?\s+build\b[^;&|\n]*(?:(?:--profile|-e)[\s=]+['"]?production\b|--auto-submit)/,
];
const EAS_READ = /^(?:build:(?:list|view)|whoami|config|diagnostics|--version|-v|help)$/;
const GH_WRITES = [
  /\bgh\s+(?:issue|pr)\s+(?:create|edit|comment|merge|close|reopen|delete|review|ready|lock|unlock|transfer|pin|unpin)\b/,
  /\bgh\s+repo\s+(?:create|delete|edit|rename|archive|unarchive|fork)\b/,
  /\bgh\s+release\s+(?:create|edit|delete|upload)\b/,
  /\bgh\s+(?:label|secret|variable)\s+(?:create|edit|delete|set|clone)\b/,
  /\bgh\s+(?:ssh-key|gpg-key)\s+(?:add|delete)\b/,
  /\bgh\s+api\b[^;&|\n]*(?:\s(?:-X|--method)[\s=]*['"]?(?:POST|PUT|PATCH|DELETE)\b|\s(?:-f|-F|--field|--raw-field|--input)\b)/i,
];
const BYPASS = [
  [/\bgit\b[^\n]*--no-verify\b/, '--no-verify skips the git hooks'],
  [/\bgit\b[^\n]*--no-gpg-sign\b/, '--no-gpg-sign skips commit signing'],
  [/-c\s*['"]?core\.hooks[Pp]ath/, 'overriding core.hooksPath skips the git hooks'],
  [/-c\s*['"]?commit\.gpg[Ss]ign/, 'overriding commit.gpgsign skips signing'],
  [/\bGIT_CONFIG_(?:PARAMETERS|COUNT|KEY_\d+|VALUE_\d+)\b/, 'GIT_CONFIG_* env overrides can disable the hooks'],
];
const FORCE_PUSH = /\bgit\b[^;&|\n]*\bpush\b[^;&|\n]*(?:\s--force(?:-with-lease|-if-includes)?\b|\s-[a-zA-Z]*f[a-zA-Z]*\b|\s\+[^\s]+)/;
const PROTECTED_REPO_KEYS =/^(?:user\.(?:name|email|signingkey)|gpg\..+|commit\.gpgsign|tag\.gpgsign|core\.hookspath)$/i;
const MESSAGE_FLAGS = new Set(['-m', '--message', '-F', '--file', '--trailer']);

const defaultProbe = {
  currentBranch(dir) {
    try { return execFileSync('git', ['-C', dir, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
    catch { return ''; }
  },
  readFile(p) { return fs.readFileSync(p, 'utf8'); },
  tmpdir() { return os.tmpdir(); },
  realpath(p) { return fs.realpathSync(p); },
};

/** Collect commit/tag message sources from a git segment. */
function messageSources(g, seg, dir, probe) {
  const texts = [...seg.heredocs];
  const unread = [];
  for (let k = 0; k < g.args.length; k++) {
    const a = g.args[k];
    const eq = a.indexOf('=');
    const flag = a.startsWith('--') && eq > 0 ? a.slice(0, eq) : a;
    let value = null;
    if (MESSAGE_FLAGS.has(flag)) value = eq > 0 && a.startsWith('--') ? a.slice(eq + 1) : g.args[++k];
    else if (/^-[a-zA-Z]*m$/.test(a) && a.length > 2) value = g.args[++k];       // -am "msg"
    else if (/^-m./.test(a)) value = a.slice(2);                                  // -m"msg"
    if (value == null) continue;
    if ((flag === '-F' || flag === '--file')) {
      if (value === '-') continue; // stdin: heredoc (already collected) or a pipe (handled by caller)
      try { texts.push(probe.readFile(path.resolve(dir, value))); } catch { unread.push(value); }
    } else texts.push(value);
  }
  const readsStdin = g.args.some((a, k) => (a === '-F' || a === '--file') && g.args[k + 1] === '-') || g.args.includes('--file=-');
  return { texts, unread, readsStdin };
}

// B8: what each role may run. Read-only roles inspect; release ships; builders build and test.
// ADR-0005 (ported from ai_builder ADR-0007): every role also gets the same argument-checked read lookups (git config reads,
// git ls-remote, gh pr/run reads, gh api GET); the tester may `git init` in a scratch directory.
// ADR-0005 (ported from ai_builder ADR-0008): implementer and tester may sync their worktree with origin/<default> (fetch, ff-only merge, rebase).
const READ_GIT = /^(?:status|diff|log|show|blame|grep|ls-files|rev-parse|branch|merge-base|cat-file|describe|shortlog)$/;
const READ_TOOLS = new Set(['cat', 'head', 'tail', 'less', 'grep', 'rg', 'ls', 'find', 'wc', 'sort', 'uniq', 'cut', 'tr', 'diff', 'jq', 'tree', 'file', 'stat', 'pwd', 'echo', 'printf', 'true', 'test', '[', 'cd', 'sed', 'awk', 'xargs', 'basename', 'dirname', 'realpath']);
const NPM_READ = /^(?:audit|ls|outdated|view|explain|why)$/;
const NPM_CHECKS = /^(?:lint|lint:[\w:-]+|typecheck|test|test:[\w:-]+|format:check|verify|doctor|harness:(?:test|validate|check))$/;
const NPX_READ = new Set(['eslint', 'tsc', 'prettier', 'expo-doctor']);
export const ROLE_COMMANDS = {
  reviewer: 'read',
  'security-reviewer': 'read',
  analyst: 'read',
  architect: 'read',
  release: 'release',
  implementer: 'build',
  tester: 'test', // build + git init in a scratch directory
};
const SUBST = /[$`]/;

/** Split args into flags (with their values) and positionals. `valueFlags` take the next arg unless written --x=v. */
function parseFlags(args, valueFlags) {
  const flags = []; const positional = [];
  for (let k = 0; k < args.length; k++) {
    const a = args[k];
    if (a === '--') { positional.push(...args.slice(k + 1)); break; }
    if (!a.startsWith('-') || a === '-') { positional.push(a); continue; }
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    const name = eq > 0 ? a.slice(0, eq) : a;
    if (eq > 0) flags.push({ name, value: a.slice(eq + 1) });
    else if (valueFlags.has(name)) { flags.push({ name, value: args[k + 1] ?? '' }); k++; }
    else flags.push({ name, value: null });
  }
  return { flags, positional };
}

/** Git global options a subagent may not use: they can set keys that execute commands. */
function gitGlobalsOk(argv) {
  for (let k = 1; k < argv.length && argv[k].startsWith('-'); k++) {
    const a = argv[k];
    if (a === '-c' || a.startsWith('--config-env') || a.startsWith('--exec-path')) return false;
    if (['-C', '--git-dir', '--work-tree', '--namespace'].includes(a)) k++;
  }
  return true;
}

const CONFIG_READ_FLAGS = new Set(['--get', '--get-all', '--get-regexp', '--list', '-l']);
const CONFIG_SAFE_FLAGS = new Set(['--local', '--global', '--system', '--worktree', '--file', '-f', '--blob', '--show-origin', '--show-scope', '--name-only', '-z', '--null', '--type', '--default', '--bool', '--int', '--bool-or-int', '--path', '--expiry-date', '--includes', '--no-includes', '--fixed-value', '--all', '--regexp', '--url', '--value', '--show-names', '--no-show-names']);
function gitConfigRead(args) {
  if (args.some((a) => SUBST.test(a))) return false;
  const { flags, positional } = parseFlags(args, new Set(['--file', '-f', '--blob', '--type', '--default', '--url', '--value']));
  if (!flags.every((f) => CONFIG_READ_FLAGS.has(f.name) || CONFIG_SAFE_FLAGS.has(f.name))) return false; // --add, --unset, --edit, unknown
  if (positional[0] === 'get' || positional[0] === 'list') return true;                           // new syntax
  const subcommands = ['set', 'unset', 'rename-section', 'remove-section', 'edit', 'get', 'list'];
  if (positional.length === 1 && !subcommands.includes(positional[0])) return true;              // implicit get: `git config <key>` (one key reads, two write)
  if (!flags.some((f) => CONFIG_READ_FLAGS.has(f.name))) return false;                          // a set
  return !['set', 'unset', 'rename-section', 'remove-section', 'edit'].includes(positional[0]);
}

const LS_REMOTE_FLAGS = new Set(['--tags', '-t', '--heads', '-h', '--branches', '-b', '--refs', '-q', '--quiet', '--exit-code', '--symref', '--sort', '--get-url']);
function lsRemoteOk(args) {
  if (args.some((a) => SUBST.test(a))) return false;
  const { flags, positional } = parseFlags(args, new Set());
  if (!flags.every((f) => LS_REMOTE_FLAGS.has(f.name))) return false;                           // --upload-pack, -u, unknown
  const repo = positional[0];
  return repo === undefined || /^[A-Za-z0-9._-]+$/.test(repo) || /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+?(?:\.git)?\/?$/.test(repo);
}

/** Read-only git subcommands, without their write/exec escape hatches. */
function readGitOk(g) {
  if (!READ_GIT.test(g.sub)) return false;
  if (g.args.some((a) => a === '--output' || a.startsWith('--output='))) return false;
  if (g.sub === 'grep' && g.args.some((a) => /^-O/.test(a) || a.startsWith('--open-files-in-pager'))) return false;
  return !(g.sub === 'branch' && g.args.some((a) => /^-[dDmMcC]$|^--(?:delete|move|copy)/.test(a)));
}

const realpathDeep = (p, probe) => { // real path of the deepest existing ancestor + the rest
  const rest = [];
  for (let cur = p; ; cur = path.dirname(cur)) {
    try { return path.join(probe.realpath(cur), ...rest.reverse()); }
    catch { if (cur === path.dirname(cur)) return null; rest.push(path.basename(cur)); }
  }
};

/** Implementer/tester (ADR-0005, from ai_builder ADR-0008): bring a worktree up to date with the default branch. Only inside a
 *  worktree; fetch from origin, fast-forward merge or rebase onto origin/<default>; no other flags. */
function syncGitOk(g, ctx) {
  if (ctx.dir == null || g.args.some((a) => SUBST.test(a)) || g.C.some((c) => SUBST.test(c))) return false;
  const gitDir = g.C.reduce((d, c) => path.resolve(d, c), ctx.dir);
  if (classify(gitDir, ctx.root, ctx.cfg).area !== 'worktree') return false;
  const main = ctx.cfg.project.defaultBranch ?? 'main';
  const { flags, positional } = parseFlags(g.args, new Set());
  const quiet = (f) => f.name === '-q' || f.name === '--quiet';
  if (g.sub === 'fetch') {
    return flags.every((f) => quiet(f) || f.name === '--prune') && positional.length <= 2
      && (positional.length === 0 || positional[0] === 'origin') && (positional.length < 2 || positional[1] === main);
  }
  if (g.sub === 'merge') {
    return flags.some((f) => f.name === '--ff-only') && flags.every((f) => quiet(f) || f.name === '--ff-only')
      && positional.length === 1 && positional[0] === `origin/${main}`;
  }
  if (g.sub === 'rebase') {
    return flags.every(quiet) && positional.length === 1 && positional[0] === `origin/${main}`; // no -i, --exec, --onto, --root
  }
  return false;
}

/** Tester: `git init` only strictly below the OS temp dir, never inside the repo. */
function scratchInit(g, ctx) {
  if (ctx.dir == null || g.args.some((a) => SUBST.test(a)) || g.C.some((c) => SUBST.test(c))) return false;
  const { flags, positional } = parseFlags(g.args, new Set(['-b', '--initial-branch', '--separate-git-dir', '--object-format', '--ref-format']));
  if (!flags.every((f) => ['-b', '--initial-branch', '--separate-git-dir', '--object-format', '--ref-format', '-q', '--quiet', '--bare'].includes(f.name))) return false; // --template, --shared
  if (positional.length > 1) return false;
  const dirs = [];
  let d = ctx.dir;
  for (const c of g.C) { d = path.resolve(d, c); dirs.push(d); }
  dirs.push(positional[0] ? path.resolve(d, positional[0]) : d);
  for (const f of flags) if (f.name === '--separate-git-dir') dirs.push(path.resolve(d, f.value));
  let tmp;
  try { tmp = ctx.probe.realpath(ctx.probe.tmpdir()); } catch { return false; }
  return dirs.every((x) => {
    const real = realpathDeep(x, ctx.probe);
    if (!real || !real.startsWith(tmp + path.sep)) return false;
    return !isRepoArea(classify(real, ctx.root, ctx.cfg).area);
  });
}

const GH_PR_FLAGS = { value: ['--json', '--jq', '-q', '--template', '-t', '--interval', '--state', '-s', '--limit', '-L', '--head', '-H', '--base', '-B', '--author', '-A', '--label', '-l', '--search', '-S', '--color', '-R', '--repo'], bool: ['--watch', '--required', '--fail-fast', '--comments', '-c', '--name-only', '--patch'] };
const GH_RUN_FLAGS = { value: ['--branch', '-b', '--workflow', '-w', '--event', '-e', '--status', '-s', '--commit', '-c', '--limit', '-L', '--json', '--jq', '-q', '--template', '-t', '--job', '-j', '--attempt', '-a', '--interval', '-i', '-R', '--repo'], bool: ['--log', '--log-failed', '--verbose', '-v', '--exit-status', '--compact'] };
const GH_API_FLAGS = { value: ['--jq', '-q', '--template', '-t', '--cache', '-H', '--header', '-X', '--method'], bool: ['--paginate', '--slurp', '--include', '-i', '--silent', '--verbose'] };
const API_PATHS = ['git/', 'tags', 'releases', 'commits', 'branches', 'compare/', 'contents/', 'pulls', 'issues', 'check-runs', 'check-suites', 'actions/runs', 'actions/workflows', 'actions/jobs'];

function ghFlagsOk(args, spec) {
  const valueFlags = new Set(spec.value);
  const expanded = args.flatMap((a) => (/^-X[A-Za-z]+$/.test(a) ? ['-X', a.slice(2)] : [a])); // -XGET
  const parsed = parseFlags(expanded, valueFlags);
  const ok = parsed.flags.every((f) => (f.value === null ? spec.bool.includes(f.name) : valueFlags.has(f.name)));
  return ok ? parsed : null;
}

/** This repo: -R <project.repo>, or no -R and the segment's directory is in the repo. */
function productRepo(flags, ctx) {
  const r = flags.filter((f) => f.name === '-R' || f.name === '--repo');
  if (r.length) return r.every((f) => f.value === ctx.cfg.project.repo);
  return ctx.dir != null && isRepoArea(classify(ctx.dir, ctx.root, ctx.cfg).area);
}

const repoMatches = (owner, repo, ctx) => {
  const full = `${owner}/${repo}`;
  if (full === ctx.cfg.project.repo) return true;
  return (ctx.cfg.ghReads?.repos ?? ['actions/*']).some((g) => g === full || (g.endsWith('/*') && g.slice(0, -2) === owner));
};

function ghLookup(argv, ctx) {
  if (Object.keys(ctx.env).length || argv.some((a) => SUBST.test(a))) return false;
  const [, group, sub, ...rest] = argv;
  if (group === 'pr' && ['view', 'checks', 'list', 'diff'].includes(sub)) {
    const p = ghFlagsOk(rest, GH_PR_FLAGS);
    return !!p && p.positional.length <= 1 && productRepo(p.flags, ctx);
  }
  if (group === 'run' && ['list', 'view', 'watch'].includes(sub)) {
    const p = ghFlagsOk(rest, GH_RUN_FLAGS);
    return !!p && p.positional.length <= 1 && productRepo(p.flags, ctx);
  }
  if (group === 'api') {
    const p = ghFlagsOk(argv.slice(2), GH_API_FLAGS);
    if (!p || p.positional.length !== 1) return false;
    for (const f of p.flags) {
      if ((f.name === '-X' || f.name === '--method') && f.value.toUpperCase() !== 'GET') return false;
      if ((f.name === '-H' || f.name === '--header') && !/^\s*(?:accept|x-github-api-version)\s*:/i.test(f.value)) return false;
    }
    const m = /^\/?repos\/([\w.-]+)\/([\w.-]+)(?:\/([^?]*))?(?:\?.*)?$/.exec(p.positional[0]);
    if (!m || /[{}]/.test(p.positional[0]) || !repoMatches(m[1], m[2], ctx)) return false;
    const sub2 = m[3] ?? '';
    // `tags` matches tags and tags/...; `git/` matches git/... only (never a sibling like tagsX).
    return sub2 === '' || API_PATHS.some((x) => (x.endsWith('/') ? sub2.startsWith(x) : sub2 === x || sub2.startsWith(`${x}/`)));
  }
  return false;
}

/** Git commands any role may run as lookups (config reads, ls-remote). */
function gitLookup(g, ctx) {
  if (Object.keys(ctx.env).length) return false;
  if (g.sub === 'config') return gitConfigRead(g.args);
  if (g.sub === 'ls-remote') return lsRemoteOk(g.args);
  return false;
}

/** Read utilities without their write and exec routes (ADR-0005, from ai_builder ADR-0007 §5). */
function readToolOk(cmd, argv, role, seg, ctx) {
  const args = argv.slice(1);
  if (cmd === 'sed') {
    if (args.some((a) => /^-[a-zA-Z]*i/.test(a) || a.startsWith('--in-place') || /^-[a-zA-Z]*f/.test(a) || a.startsWith('--file'))) return false;
    const scripts = [];
    for (let k = 0; k < args.length; k++) if (args[k] === '-e' || args[k] === '--expression') scripts.push(args[++k] ?? ''); else if (args[k].startsWith('--expression=')) scripts.push(args[k].slice(13));
    if (!scripts.length) { const first = args.find((a) => !a.startsWith('-')); if (first !== undefined) scripts.push(first); }
    for (const s of scripts) {
      for (const m of s.matchAll(/s([^\\\n\w\s])((?:\\.|(?!\1).)*)\1((?:\\.|(?!\1).)*)\1([A-Za-z0-9]*)/g)) if (/[we]/.test(m[4])) return false;
      if (/(?:^|[;{}\n0-9$\/!])\s*[wWerR](?:\s|$|;)/.test(s)) return false;
    }
    return true;
  }
  if (cmd === 'awk') {
    let k = 0;
    for (; k < args.length && args[k].startsWith('-'); k++) {
      if (args[k] === '-f' || args[k].startsWith('--file')) return false;
      if (args[k] === '-F' || args[k] === '-v') k++;
    }
    return !/system|getline|[|>]/.test(args[k] ?? '');
  }
  if (cmd === 'xargs') {
    let k = 0;
    for (; k < args.length && args[k].startsWith('-'); k++) if (['-I', '-L', '-n', '-P', '-s', '-d', '-E', '-a', '--arg-file', '--delimiter', '--max-args', '--max-procs', '--max-lines', '--replace', '--eof'].includes(args[k])) k++;
    const inner = args.slice(k);
    return !inner.length || roleAllows(role, inner, { ...seg, redirects: [] }, ctx);
  }
  if (cmd === 'sort' && args.some((a) => /^-[a-zA-Z]*o/.test(a) || a.startsWith('--output'))) return false;
  if (cmd === 'uniq') {
    const { positional } = parseFlags(args, new Set(['-f', '-s', '-w', '--skip-fields', '--skip-chars', '--check-chars']));
    if (positional.length > 1) return false;
  }
  if (cmd === 'find' && args.some((a) => ['-delete', '-exec', '-execdir', '-ok', '-okdir', '-fprint', '-fprint0', '-fprintf', '-fls'].includes(a))) return false;
  if (cmd === 'tree' && args.some((a) => a === '-o' || /^-[a-zA-Z]*o$/.test(a))) return false;
  if (cmd === 'file' && args.some((a) => a === '-C' || a === '--compile')) return false;
  return READ_TOOLS.has(cmd);
}

function roleAllows(role, argv, seg, ctx) {
  const cmd = base(argv[0] ?? '');
  const g = parseGit(argv);
  if (g && !gitGlobalsOk(argv)) return false;                                  // no -c / --config-env / --exec-path
  if (g && (g.sub === 'config' || g.sub === 'ls-remote')) return gitLookup(g, ctx);
  if (cmd === 'gh') return ghLookup(argv, ctx);
  const readOnly = () => {
    if (seg.redirects.some((r) => r !== '/dev/null')) return false;            // no writing through redirects
    if (g) return readGitOk(g);
    if (cmd === 'npm' || cmd === 'pnpm') return NPM_READ.test(argv[1] ?? '') || (argv[1] === 'run' && NPM_CHECKS.test(argv[2] ?? ''));
    if (cmd === 'npx') return NPX_READ.has(argv[1]) && !argv.includes('--fix') && !argv.includes('--write');
    return readToolOk(cmd, argv, role, seg, ctx);
  };
  if (role === 'read') return readOnly();
  if (role === 'release') {
    // Sync an unpushed item branch with the default branch before the first push (same narrow rule as builders).
    if (g && ['merge', 'rebase'].includes(g.sub)) return !Object.keys(ctx.env).length && syncGitOk(g, ctx);
    if (g) return readGitOk(g) || ['add', 'commit', 'push', 'fetch', 'restore', 'reset', 'switch', 'checkout', 'stash'].includes(g.sub);
    if (cmd === 'node') return /harness\/scripts\/(?:gh-write|cycle|worktree)\.mjs$/.test(argv[1] ?? '');
    return readOnly();
  }
  if (role === 'build' || role === 'test') {
    // EAS: read commands only (cloud builds use the shared quota; outward-facing ones are B10).
    const easSub = cmd === 'eas' || cmd === 'eas-cli' ? argv[1] : cmd === 'npx' && ['eas', 'eas-cli'].includes(argv[1]) ? argv[2] : null;
    if (easSub !== null) return EAS_READ.test(easSub ?? '');
    if (g) {
      if (g.sub === 'init') return role === 'test' && !Object.keys(ctx.env).length && scratchInit(g, ctx);
      if (['fetch', 'merge', 'rebase'].includes(g.sub)) return !Object.keys(ctx.env).length && syncGitOk(g, ctx);
      return readGitOk(g) || ['add', 'restore', 'stash', 'mv', 'rm'].includes(g.sub); // committing is the release role's job
    }
    return true; // build tools, package scripts, file utilities: the other rules still apply
  }
  return false;
}

const operands = (args) => args.filter((a) => !a.startsWith('-'));

/** Paths a shell segment would write (B9). Best effort: scripts run by build tools are covered by P1 and CI-2. */
export function writeTargets(cmd, argv, seg, g) {
  const out = seg.redirects.filter((r) => r !== '/dev/null');
  const args = argv.slice(1);
  if (['tee', 'touch', 'truncate', 'mkdir', 'rm', 'rmdir', 'unlink', 'chmod', 'chown'].includes(cmd)) {
    const ops = operands(args);
    out.push(...(['chmod', 'chown'].includes(cmd) ? ops.slice(1) : ops));
  }
  if (['cp', 'mv', 'ln', 'install', 'rsync'].includes(cmd)) { const ops = operands(args); if (ops.length) out.push(ops.at(-1)); if (cmd === 'mv') out.push(...ops.slice(0, -1)); }
  if (cmd === 'sed' && args.some((a) => /^-[a-zA-Z]*i/.test(a) || a.startsWith('--in-place'))) {
    const hasE = args.some((a) => a === '-e' || a === '--expression' || a.startsWith('--expression='));
    const ops = [];
    for (let k = 0; k < args.length; k++) { if (args[k] === '-e' || args[k] === '--expression') { k++; continue; } if (!args[k].startsWith('-')) ops.push(args[k]); }
    out.push(...(hasE ? ops : ops.slice(1)));
  }
  if (g && ['mv', 'rm'].includes(g.sub)) out.push(...operands(g.args));
  return out;
}

/** @returns {null | {rule: string, reason: string}} */
export function evaluateBash({ command, cwd, root, cfg, rules, probe = defaultProbe, agentType }) {
  const raw = command ?? '';
  // B10 first: its reason is the useful one, for the lead and subagents alike.
  if (EAS.test(raw) && EAS_OUTWARD.some((re) => re.test(raw))) return { rule: 'B10', reason: 'store submissions, OTA updates, production builds and EAS credentials reach real users or accounts; only the user runs them, after confirming.' };
  if (agentType) {
    const role = ROLE_COMMANDS[agentType];
    if (!role) return { rule: 'B8', reason: `agent type "${agentType}" may not run shell commands` };
    let dir = path.resolve(cwd || root);
    for (const seg of splitCommand(raw)) {
      const { env, argv } = commandOf(seg.words);
      if (argv.length && !roleAllows(role, argv, seg, { env, dir, root, cfg, probe })) {
        const scope = { read: 'read-only commands', release: 'git (incl. syncing with origin/main inside a worktree), gh-write, cycle and worktree scripts', build: 'build/test tools; no commits', test: 'build/test tools and git init in a scratch dir; no commits' }[role];
        return { rule: 'B8', reason: `"${argv.slice(0, 3).join(' ')}" is outside the ${agentType} role (${scope}; read lookups: git config <key> or --get, git ls-remote, gh pr/run reads, gh api GET on allowed repos, per ADR-0005).` };
      }
      if (base(argv[0] ?? '') === 'cd') dir = dir == null || SUBST.test(argv[1] ?? '') ? null : path.resolve(dir, argv[1] ?? process.env.HOME ?? '/');
    }
  }
  // Raw-text rules first: they also catch nested shells (sh -c, eval, $(...)).
  for (const [re, why] of BYPASS) if (re.test(raw)) return { rule: 'B4', reason: `${why}. Never bypass the guards; fix the cause or ask the user.` };
  if (FORCE_PUSH.test(raw)) return { rule: 'B2', reason: 'force-push is not allowed. Push a new commit instead.' };
  for (const re of GH_WRITES) if (re.test(raw)) return { rule: 'B3', reason: 'GitHub writes go through `node harness/scripts/gh-write.mjs` only (it validates the text).' };
  if (SECRET_FILE.test(raw)) return { rule: 'B5', reason: 'env files, keystores and service credentials hold secrets and may not be read or written through the shell. Use .env.example for documentation.' };

  let dir = path.resolve(cwd || root);
  const segments = splitCommand(raw);
  for (const seg of segments) {
    const { env, argv } = commandOf(seg.words);
    const cmd = base(argv[0]);
    const g = parseGit(argv);

    // B9: subagents never write protected harness paths or the main checkout through the shell.
    if (agentType && dir != null) {
      for (const t of writeTargets(cmd, argv, seg, g)) {
        const c = classify(path.resolve(dir, t), root, cfg);
        if (!isRepoArea(c.area) || isRuntime(cfg, c.repoRel)) continue;
        if (isProtected(cfg, c.repoRel)) return { rule: 'B9', reason: `"${t}" is a protected harness path; subagents never change the harness.` };
        if (c.area === 'main') return { rule: 'B9', reason: `"${t}" is in the main checkout; work in the worktree the lead named.` };
      }
    }

    if (cmd === 'cd') { dir = dir == null || SUBST.test(argv[1] ?? '') ? null : path.resolve(dir, argv[1] ?? process.env.HOME ?? '/'); continue; }
    if (Object.keys(env).some((k) => /^GIT_CONFIG/.test(k))) return { rule: 'B4', reason: 'GIT_CONFIG_* env overrides can disable the hooks.' };

    if (!g) continue;
    const gitDir = g.C.reduce((d, c) => path.resolve(d ?? root, c), dir ?? root);
    const inRepo = isRepoArea(classify(gitDir, root, cfg).area);

    // B4: config changes and short --no-verify.
    for (const c of g.configs) {
      const key = c.split('=')[0];
      if (/^core\.hookspath$/i.test(key) || (inRepo && PROTECTED_REPO_KEYS.test(key))) return { rule: 'B4', reason: `overriding ${key} is not allowed.` };
    }
    if (g.sub === 'config') {
      const positional = g.args.filter((a) => !a.startsWith('-'));
      const reading = g.args.some((a) => ['--get', '--get-all', '--get-regexp', '--list', '-l', '--show-origin'].includes(a)) || positional.length < 2 && !g.args.some((a) => /^--(?:unset|add|replace-all|unset-all|rename-section|remove-section)/.test(a));
      const key = positional[0] ?? '';
      if (!reading && (/^core\.hookspath$/i.test(key) || (inRepo && PROTECTED_REPO_KEYS.test(key)))) {
        return { rule: 'B4', reason: `changing ${key} is reserved to setup-repo. Ask the user if it looks wrong.` };
      }
    }
    if (g.sub === 'commit' && g.args.some((a) => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(a))) return { rule: 'B4', reason: '-n (no-verify) skips the git hooks.' };

    if (!inRepo) continue; // scratch repos outside this one (e.g. a tester's fresh-clone check)

    // B1: commit and tag messages.
    if (g.sub === 'commit' || g.sub === 'tag') {
      const { texts, unread, readsStdin } = messageSources(g, seg, gitDir, probe);
      if (unread.length) return { rule: 'B1', reason: `cannot read message file ${unread.join(', ')} to check it.` };
      // Piped message: scan the whole command, minus absolute paths, with escapes (\n, \t) as newlines.
      if (readsStdin && !seg.heredocs.length) texts.push(raw.replace(/(?:^|\s)\/[^\s'"]+/g, ' ').replace(/\\[ntr]/g, '\n'));
      for (const t of texts) {
        const hits = findAttribution(rules, t);
        if (hits.length) return { rule: 'B1', reason: `the message carries AI attribution (${hits.map((h) => `"${h.match}"`).join(', ')}). Commits are the user's own: no AI trailers or footers.` };
      }
    }

    // B2: push targets.
    if (g.sub === 'push') {
      const main = cfg.project.defaultBranch ?? 'main';
      if (g.args.some((a) => ['--all', '--mirror', '--delete', '-d', '--prune'].includes(a))) return { rule: 'B2', reason: '--all, --mirror, --delete and --prune are not allowed.' };
      const positional = g.args.filter((a) => !a.startsWith('-'));
      const refspecs = positional.slice(1);
      if (refspecs.some((r) => r.startsWith(':'))) return { rule: 'B2', reason: 'deleting remote branches is not allowed.' };
      const targets = refspecs.map((r) => (r.includes(':') ? r.split(':')[1] : r).replace(/^refs\/heads\//, ''));
      if (targets.includes(main) || (refspecs.length === 0 && probe.currentBranch(gitDir) === main) || targets.includes('HEAD') && probe.currentBranch(gitDir) === main) {
        return { rule: 'B2', reason: `pushing to ${main} is not allowed. Push the feature branch; the user merges the PR.` };
      }
    }
  }
  return null;
}

async function main() {
  let out;
  try {
    const input = await readInput();
    const cfg = loadConfig('project');
    const rules = loadRules(ROOT);
    const verdict = evaluateBash({ command: input.tool_input?.command, cwd: input.cwd, root: ROOT, cfg, rules, agentType: input.agent_type });
    if (verdict) out = deny(verdict.rule, verdict.reason);
  } catch (e) {
    out = deny('E0', `guard-bash failed (${e.message}); failing closed. Fix the harness before continuing.`);
  }
  if (out) process.stdout.write(JSON.stringify(out));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
