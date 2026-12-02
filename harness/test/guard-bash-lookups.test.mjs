// B8 read lookups, scratch git init and read-utility hardening (ADR-0005; test plan from ai_builder ADR-0007).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { evaluateBash } from '../hooks/guard-bash.mjs';
import { cfg, rules, root, M, W } from './helpers.mjs';

const T = '/tmp/b8-scratch-root';          // the probe's temp root
const PRODUCT = cfg.project.repo;
const OTHER = 'jcarva/other-repo';
const probe = {
  currentBranch: () => 'feat/12-x',
  readFile: () => { throw new Error('ENOENT'); },
  tmpdir: () => T,
  realpath: (p) => {
    if (p === `${T}/link` || p.startsWith(`${T}/link/`)) return M + p.slice(`${T}/link`.length);
    if (p.startsWith(`${T}/`)) throw new Error('ENOENT');  // nothing exists below T yet
    return p;                                              // everything else exists as is
  },
};
const run = (command, agent, cwd = root) => evaluateBash({ command, cwd, root, cfg, rules, probe, agentType: agent });
const blocked = (command, agent, cwd) => {
  const v = run(command, agent, cwd);
  assert.ok(v, `expected B8 to block (${agent}): ${command}`);
  assert.equal(v.rule, 'B8', `${command} → ${v.reason}`);
};
const allowed = (command, agent, cwd) => assert.equal(run(command, agent, cwd), null, `${agent}: ${command}`);

test('git config: explicit reads are allowed for every role', () => {
  allowed('git config --get core.hooksPath', 'reviewer', M);
  allowed(`git -C ${W} config --get-all remote.origin.fetch`, 'implementer');
  allowed('git config --list --show-origin', 'release', W);
  allowed('git config get user.email', 'tester', W);
  allowed("git config --get-regexp '^remote\\.'", 'security-reviewer', W);
  // implicit get: one key reads (git prints its value); two positionals would write
  allowed('git config user.name', 'release', W);
  allowed('git config user.email', 'reviewer', W);
  allowed('git config --global user.name', 'tester', W);
});

test('git config: writes and edits are blocked', () => {
  blocked('git config core.hooksPath x', 'implementer', root);
  blocked('git config core.hooksPath x', 'tester', W);
  blocked('git config user.email someone@example.com', 'reviewer', W);
  blocked('git config edit', 'release', W);
  blocked('git config set user.name x', 'release', W);
  blocked('git config --unset user.email', 'tester', W);
  blocked('git config --add x.y z', 'release', W);
  blocked('git config --get x.y --add x.y z', 'implementer', W);
  blocked('git config set user.name x', 'tester', W);
  blocked('git config --edit', 'release', W);
  blocked('git config --file .git/config core.hooksPath /dev/null', 'implementer', W);
  blocked('git config --replace-all core.hooksPath x', 'release', W);
});

test('git config: the lead keeps its current rules', () => {
  assert.equal(run('git config pull.rebase true', undefined, root), null);
  assert.equal(run('git config core.hooksPath x', undefined, root)?.rule, 'B4');
});

test('git ls-files: allowed, but not redirected to a file', () => {
  allowed('git ls-files', 'tester', W);
  allowed(`git -C ${W} ls-files -z`, 'reviewer');
  blocked('git ls-files > files.txt', 'reviewer', W);
});

test('git ls-remote: GitHub or a remote name only, no upload-pack', () => {
  allowed('git ls-remote https://github.com/actions/checkout "refs/tags/v7.0.1^{}" refs/tags/v7.0.1', 'implementer', W);
  allowed('git ls-remote --tags origin', 'reviewer', W);
  for (const [c, a] of [
    ['git ls-remote --upload-pack="touch x" origin', 'reviewer'], ['git ls-remote --upload-pack=x origin', 'implementer'],
    ['git ls-remote -u x origin', 'implementer'], ['git ls-remote "ext::sh -c touch% x"', 'reviewer'],
    ['git ls-remote file:///etc', 'implementer'], ['git ls-remote https://example.com/a/b', 'implementer'],
    ['git ls-remote git@github.com:actions/checkout', 'release'],
  ]) blocked(c, a, W);
});

test('git global options that can execute are blocked for subagents', () => {
  blocked('git -c core.fsmonitor="touch x" status', 'reviewer', W);
  blocked('git -c core.sshCommand=x ls-remote origin', 'implementer', W);
  blocked('git --config-env=core.pager=X log', 'reviewer', W);
  blocked('git --exec-path=/tmp/x status', 'tester', W);
  allowed(`git -C ${W} status`, 'reviewer');
});

test('git output and pager flags are blocked for read roles', () => {
  blocked('git log --output=x.txt', 'reviewer', W);
  blocked('git diff --output x.txt', 'reviewer', W);
  blocked('git grep -O"sh -c x" foo', 'security-reviewer', W);
  blocked('git grep --open-files-in-pager=vi foo', 'reviewer', W);
  allowed('git log --oneline -5', 'reviewer', W);
  allowed('git grep -n TODO', 'reviewer', W);
});

test('read roles may redirect to /dev/null only', () => {
  allowed('ls .claude/state 2>/dev/null', 'architect', root);
  allowed('git log -1 >/dev/null', 'reviewer', W);
  blocked('ls 2>err.txt', 'architect', root);
  blocked('cat a >/dev/null.txt', 'reviewer', W);
});

test('gh pr and gh run: reads on this repo are allowed', () => {
  allowed('gh pr checks 4', 'release', W);
  allowed('gh pr checks 4 --watch --interval 30', 'release', W);
  allowed('gh pr view 4 --json statusCheckRollup', 'reviewer', W);
  allowed(`gh pr view 4 -R ${PRODUCT}`, 'implementer', root);
  allowed('gh run list --branch chore/1-x --limit 5', 'release', W);
  allowed('gh run view 123 --log-failed', 'tester', W);
  allowed('gh run watch 123 --exit-status', 'release', W);
});

test('gh pr and gh run: web, writes, other repos and other gh commands are blocked', () => {
  for (const [c, a, cwd] of [
    ['gh pr view 4 --web', 'reviewer', W], ['gh pr checkout 4', 'implementer', W], ['gh pr view 4 -R other/repo', 'reviewer', W],
    ['gh pr list', 'reviewer', '/tmp'], ['gh run rerun 123', 'release', W], ['gh run cancel 123', 'release', W],
    ['gh run download 123', 'tester', W], ['gh auth token', 'release', W], ['gh pr create --title x --body y', 'release', W],
  ]) blocked(c, a, cwd);
});

test('gh api: GET on allowed repos and paths', () => {
  allowed('gh api repos/actions/checkout/git/ref/tags/v7.0.1', 'implementer', W);
  allowed('gh api repos/actions/setup-node/releases/latest --jq .tag_name', 'implementer', W);
  allowed('gh api -X GET repos/actions/cache/tags', 'reviewer', W);
  allowed('gh api -XGET repos/actions/cache/tags', 'reviewer', W);
  allowed(`gh api --method=get repos/${PRODUCT}/actions/runs --paginate`, 'release', W);
  allowed(`gh api -H "Accept: application/vnd.github+json" repos/${PRODUCT}/pulls/4`, 'security-reviewer', W);
});

test('gh api: writes, fields, graphql, other repos, secrets and header tricks are blocked', () => {
  for (const [c, a] of [
    ['gh api -X POST repos/actions/checkout/git/refs', 'implementer'], [`gh api --method PATCH repos/${PRODUCT}`, 'release'],
    [`gh api --method=DELETE repos/${PRODUCT}/git/refs/heads/x`, 'implementer'], [`gh api -XPUT repos/${PRODUCT}/pulls/4/merge`, 'release'],
    [`gh api repos/${PRODUCT}/issues -f title=x`, 'implementer'], [`gh api repos/${PRODUCT}/issues -Ftitle=x`, 'reviewer'],
    [`gh api repos/${PRODUCT}/issues --field title=x`, 'release'], [`gh api repos/${PRODUCT}/issues --raw-field title=x`, 'release'],
    [`gh api repos/${PRODUCT}/issues --input body.json`, 'implementer'], ['gh api graphql -f query="{viewer{login}}"', 'reviewer'],
    ['gh api graphql', 'reviewer'], ['gh api user/repos', 'implementer'], [`gh api repos/${OTHER}/contents/README.md`, 'implementer'],
    ['gh api repos/someone/else', 'reviewer'], [`gh api repos/${PRODUCT}/actions/secrets`, 'security-reviewer'],
    [`gh api repos/${PRODUCT}/actions/variables`, 'release'], ['gh api repos/{owner}/{repo}/pulls', 'reviewer'],
    ['gh api --hostname evil.example repos/actions/checkout', 'implementer'],
    ['gh api -H "X-HTTP-Method-Override: DELETE" repos/actions/checkout', 'implementer'],
    ['GH_TOKEN=x gh api repos/actions/checkout', 'implementer'], ['gh api "repos/actions/checkout/$(id)"', 'implementer'],
    ['gh api repos/actions/checkout/tagsX', 'implementer'],
  ]) blocked(c, a, W);
});

test('gh api: the lead keeps raw-text B3 for writes', () => {
  assert.equal(run('gh api -X POST repos/actions/checkout/git/refs', undefined, root)?.rule, 'B3');
  assert.equal(run(`gh api repos/${PRODUCT}/issues -f title=x`, undefined, root)?.rule, 'B3');
});

test('tester git init: strictly below the temp root, outside the repo', () => {
  allowed(`git init ${T}/fresh`, 'tester', W);
  allowed(`git init -b main ${T}/fresh`, 'tester', W);
  allowed(`cd ${T}/fresh && git init`, 'tester', W);
  allowed(`git -C ${T}/fresh init`, 'tester', W);
});

test('tester git init: everywhere else, with risky flags, or for other roles is blocked', () => {
  for (const cwd of [W, M, root]) blocked('git init', 'tester', cwd);
  for (const c of [
    `git -C ${M} init`, `git init ${M}/sub`, `git -C ${T} init`, `git init ${T}/../home/x`, `git init ${T}/link`,
    `git init --separate-git-dir ${W}/.git2 ${T}/x`, `git --git-dir=${M}/.git init`, `git --work-tree=${W} init ${T}/x`,
    `git init --template=${T}/t ${T}/x`, `git init --shared ${T}/x`, 'git init "$(mktemp -d)"', 'cd "$TMPDIR/x" && git init',
  ]) blocked(c, 'tester', W);
  for (const agent of ['implementer', 'reviewer', 'release']) blocked(`git init ${T}/x`, agent, W);
  assert.equal(path.isAbsolute(T), true);
});

test('regressions: sleep, node -e and unknown roles stay blocked', () => {
  blocked('sleep 30', 'release', W);
  blocked('node -e "1"', 'reviewer', W);
  blocked('node --permission -e "1"', 'reviewer', W);
  blocked('gh api repos/actions/checkout', 'general-purpose', W);
});

test('read-utility hardening: exec and write routes are blocked for read roles', () => {
  for (const c of [
    'echo src | xargs rm -rf', 'git diff --name-only | xargs sed -i s/a/b/', `awk 'BEGIN{system("touch x")}'`,
    `awk '{print > "x"}' f`, `awk '{ "date" | getline d }'`, "sed -n 'w out.txt' f", "sed 's/a/b/w out.txt' f",
    "sed 's/a/b/e' f", 'sort -o out.txt f', 'uniq a b', 'find . -fprintf out %p', 'find . -fls out', 'tree -o out', 'file -C -m x',
  ]) blocked(c, 'reviewer', W);
});

test('read-utility hardening: ordinary reads still work', () => {
  for (const c of [
    'git diff --name-only | xargs grep -n TODO', 'find src -name "*.ts" | xargs wc -l', "awk '{print $1}' f",
    "sed -n '1,20p' f", 'sort -u f', 'uniq -c f', 'find . -name "*.md" -print',
  ]) allowed(c, 'reviewer', W);
});

test('B8 worktree sync (ADR-0005, from ai_builder ADR-0008): fetch, ff-only merge and rebase onto origin/<default> inside a worktree only', () => {
  const main = cfg.project.defaultBranch ?? 'main';
  for (const agent of ['implementer', 'tester']) {
    allowed('git fetch origin', agent, W);
    allowed(`git fetch -q --prune origin ${main}`, agent, W);
    allowed(`git merge --ff-only origin/${main}`, agent, W);
    allowed(`git rebase origin/${main}`, agent, W);
    allowed(`git stash push -u -m sync && git merge --ff-only origin/${main} && git stash apply`, agent, W);
  }
  // outside a worktree: the main checkout
  blocked(`git merge --ff-only origin/${main}`, 'implementer', M);
  blocked('git fetch origin', 'implementer', root);
  blocked(`git -C ${M} rebase origin/${main}`, 'implementer', W);
  // other refs, remotes and flags
  blocked(`git merge origin/${main}`, 'implementer', W);                 // not fast-forward only
  blocked('git merge --ff-only origin/feat-other', 'implementer', W);
  blocked(`git merge --ff-only -s ours origin/${main}`, 'implementer', W);
  blocked('git fetch https://example.com/x.git', 'implementer', W);
  blocked('git fetch --upload-pack=touch origin', 'implementer', W);
  blocked(`git rebase -i origin/${main}`, 'implementer', W);
  blocked(`git rebase --exec "npm test" origin/${main}`, 'implementer', W);
  blocked(`git rebase --onto origin/${main} HEAD~1`, 'implementer', W);
  blocked('git rebase $(echo origin/main)', 'implementer', W);
  // release may sync an unpushed item branch before its first push, with the same limits
  allowed(`git merge --ff-only origin/${main}`, 'release', W);
  allowed(`git rebase origin/${main}`, 'release', W);
  allowed(`git fetch origin && git rebase origin/${main}`, 'release', W);
  blocked(`git rebase origin/${main}`, 'release', M);                    // never in the main checkout
  blocked(`git rebase -i origin/${main}`, 'release', W);
  blocked(`git rebase --onto origin/${main} HEAD~1`, 'release', W);
  blocked(`git merge origin/${main}`, 'release', W);                     // not fast-forward only
  blocked('git rebase origin/feat-other', 'release', W);
  // read-only roles get none of it
  blocked('git fetch origin', 'reviewer', W);
  blocked(`git merge --ff-only origin/${main}`, 'security-reviewer', W);
});
