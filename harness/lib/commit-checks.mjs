// Checks shared by the git hooks dispatcher, gh-write's pre-ship and the CI pr-check.
//   P1 protected harness paths change only on harness branches, and harness branches change nothing else
//      (docs aside); not enforced before the default branch is first published (bootstrap)
import { execFileSync } from 'node:child_process';
import { findAttribution, findSecrets, isSecretFile, matchAny } from './patterns.mjs';
import { isProtected } from './paths.mjs';

export const git = (cwd, args, opts = {}) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trimEnd();

export const gitTry = (cwd, args) => { try { return git(cwd, args); } catch { return ''; } };

const CONVENTIONAL = /^(?:feat|fix|chore|docs|refactor|perf|test|build|ci|style|revert)(?:\([\w./-]+\))?!?: \S.*$|^(?:fixup|squash|amend)! .+$/;

/** Strip git's comment lines and the verbose-commit diff. */
export function cleanMessage(msg) {
  const cut = msg.indexOf('# ------------------------ >8 ------------------------');
  return (cut >= 0 ? msg.slice(0, cut) : msg).split('\n').filter((l) => !l.startsWith('#')).join('\n').trim();
}

/** Commit-message problems: AI attribution, credentials, Conventional Commits. */
export function checkMessage(rules, rawMsg) {
  const msg = cleanMessage(rawMsg);
  const problems = [];
  if (!msg) problems.push('empty commit message');
  const hits = findAttribution(rules, msg);
  if (hits.length) problems.push(`AI attribution: ${hits.map((h) => `"${h.match}"`).join(', ')} (commits are the user's own; no AI trailers or footers)`);
  const secrets = findSecrets(msg);
  if (secrets.length) problems.push(`the message looks like it contains a credential (${secrets.join(', ')})`);
  const subject = msg.split('\n')[0] ?? '';
  if (msg && !CONVENTIONAL.test(subject)) problems.push(`subject is not a Conventional Commit: "${subject}"`);
  return problems;
}

/**
 * P1: which files a branch may change. Non-harness branches never touch protected paths; harness
 * branches touch only protected paths and docs (an ADR usually comes with a harness change).
 * Before the default branch is published (bootstrap), anything goes.
 */
export function checkChangedFiles(files, cfg, branch, { published = true } = {}) {
  if (!published) return [];
  const prot = files.filter((f) => isProtected(cfg, f));
  if (branch?.startsWith(cfg.harnessBranchPrefix)) {
    const other = files.filter((f) => !isProtected(cfg, f) && !matchAny(['docs/**'], f));
    return other.length ? [`[P1] a harness branch changes only protected paths and docs; also changed: ${other.slice(0, 5).join(', ')}${other.length > 5 ? ', …' : ''}`] : [];
  }
  return prot.length ? [`[P1] protected harness paths changed on "${branch}": ${prot.slice(0, 5).join(', ')}${prot.length > 5 ? ', …' : ''}. Harness changes go on a ${cfg.harnessBranchPrefix}<slug> branch, in a harness-only PR`] : [];
}

/** Secret files and credential-shaped added lines in a unified diff (`-U0`). */
export function checkDiffSecrets(rules, names, diff) {
  const problems = [];
  for (const n of names) if (isSecretFile(rules, n)) problems.push(`secret file: ${n} (keystores, env files and service credentials never go in the repo)`);
  let file = '';
  const added = new Map();
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) { file = line.slice(4).replace(/^b\//, ''); continue; }
    if (line.startsWith('+') && file) added.set(file, (added.get(file) ?? '') + line.slice(1) + '\n');
  }
  for (const [f, text] of added) {
    const s = findSecrets(text);
    if (s.length) problems.push(`credential-shaped text in ${f}: ${s.join(', ')}`);
  }
  return problems;
}

/** Expected identity: the user's global git identity, pinned locally by setup-repo. */
export function expectedIdentity(repo) {
  const global = { name: gitTry(repo, ['config', '--global', 'user.name']), email: gitTry(repo, ['config', '--global', 'user.email']) };
  const local = { name: gitTry(repo, ['config', '--local', 'user.name']), email: gitTry(repo, ['config', '--local', 'user.email']) };
  return { global, local };
}

/** Repo configuration problems: pinned identity and signing. */
export function checkRepoConfig(repo, expectedKeyPath) {
  const problems = [];
  const { global, local } = expectedIdentity(repo);
  if (!global.name || !global.email) problems.push('global git user.name/user.email are not set');
  if (local.name !== global.name || local.email !== global.email) problems.push('the repo identity is not the pinned user identity (run setup-repo)');
  // The effective identity reflects -c overrides and GIT_AUTHOR_*/GIT_COMMITTER_* env, unlike the stored config.
  for (const who of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT']) {
    const m = /^(.*) <([^>]*)>/.exec(gitTry(repo, ['var', who]));
    if (!m || m[1] !== global.name || m[2] !== global.email) problems.push(`${who === 'GIT_AUTHOR_IDENT' ? 'author' : 'committer'} "${m ? `${m[1]} <${m[2]}>` : '?'}" is not the pinned user identity`);
  }
  if (gitTry(repo, ['config', '--get', 'commit.gpgsign']) !== 'true') problems.push('commit.gpgsign is not true');
  if (gitTry(repo, ['config', '--get', 'gpg.format']) !== 'ssh') problems.push('gpg.format is not ssh');
  const key = gitTry(repo, ['config', '--get', 'user.signingkey']);
  if (!key || (expectedKeyPath && key !== expectedKeyPath)) problems.push(`user.signingkey is "${key || '(unset)'}", expected ${expectedKeyPath}`);
  if (!gitTry(repo, ['config', '--get', 'gpg.ssh.allowedSignersFile'])) problems.push('gpg.ssh.allowedSignersFile is not set (signatures cannot be verified)');
  return { problems, identity: global };
}

/** True once the default branch exists on origin: from then on, every change lands through a PR. */
export function isPublished(repo, cfg) {
  return !!gitTry(repo, ['rev-parse', '--verify', '-q', `refs/remotes/origin/${cfg.project.defaultBranch}`]);
}

/** Problems in the staged change: secret files, credential-shaped lines, protected paths on the wrong branch. */
export function checkStaged(repo, rules, cfg) {
  const names = git(repo, ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMRD']).split('\0').filter(Boolean);
  const diff = git(repo, ['diff', '--cached', '-U0', '--no-color', '--no-ext-diff', '--diff-filter=ACMR'], { maxBuffer: 64 * 1024 * 1024 });
  const branch = gitTry(repo, ['rev-parse', '--abbrev-ref', 'HEAD']);
  return [
    ...checkDiffSecrets(rules, names, diff),
    ...checkChangedFiles(names, cfg, branch, { published: isPublished(repo, cfg) }),
  ];
}

/** Problems with commits about to be published: author identity, signature, message. */
export function checkCommits(repo, range, rules, identity) {
  const problems = [];
  const out = gitTry(repo, ['log', '--format=%H%x1f%an%x1f%ae%x1f%G?%x1f%B%x1e', range]);
  for (const rec of out.split('\x1e').map((r) => r.trim()).filter(Boolean)) {
    const [sha, an, ae, sig, body] = rec.split('\x1f');
    const s = sha.slice(0, 8);
    if (an !== identity.name || ae !== identity.email) problems.push(`${s}: author "${an} <${ae}>" is not the pinned identity`);
    if (sig !== 'G') problems.push(`${s}: signature status "${sig}" (expected G = good signature by the pinned key)`);
    for (const p of checkMessage(rules, body ?? '')) problems.push(`${s}: ${p}`);
  }
  return problems;
}
