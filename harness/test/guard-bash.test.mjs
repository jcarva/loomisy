import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBash } from '../hooks/guard-bash.mjs';
import { cfg, rules, root, M, W, H } from './helpers.mjs';

const probe = (branch = 'feat/12-x', files = {}) => ({
  currentBranch: () => branch,
  readFile: (p) => { if (p in files) return files[p]; throw new Error('ENOENT'); },
});
const run = (command, { cwd = root, branch, files, agent } = {}) => evaluateBash({ command, cwd, root, cfg, rules, probe: probe(branch, files), agentType: agent });
const blocked = (rule, command, opts) => {
  const v = run(command, opts);
  assert.ok(v, `expected ${rule} to block: ${command}`);
  assert.equal(v.rule, rule, `${command} → ${v.reason}`);
};
const allowed = (command, opts) => assert.equal(run(command, opts), null, command);

test('B1 blocks AI attribution in commit and tag messages, in worktrees and the main checkout', () => {
  blocked('B1', `git commit -m "feat: add score" -m "Co-Authored-By: Someone <x@y.z>"`, { cwd: W });
  blocked('B1', `git commit -m "feat: x" --trailer "Co-authored-by: Bot <b@c.d>"`, { cwd: W });
  blocked('B1', `git commit -F - <<'EOF'\nfeat: x\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\nEOF`, { cwd: W });
  blocked('B1', 'git commit -F msg.txt', { cwd: W, files: { [`${W}/msg.txt`]: 'feat: x\n\nCo-Authored-By: x' } });
  blocked('B1', 'git commit -F missing.txt', { cwd: W });
  blocked('B1', `git tag -a v1 -m "release 🤖"`, { cwd: M });
  blocked('B1', `printf 'feat: x\\n\\nCo-Authored-By: y' | git commit -F -`, { cwd: W });
});

test('B1 allows clean messages, including harness commits that name the harness files', () => {
  allowed(`git commit -m "feat: score new strokes only (#14)" -m "Refs #14"`, { cwd: W });
  allowed(`cd ${H} && git commit -F - <<'EOF'\nchore: tighten B9 in .claude and CLAUDE.md\n\nRefs #3\nEOF`);
  allowed('git -C /tmp/scratch commit -m "anything"', { cwd: W }); // a scratch repo outside this one
});

test('B2 blocks pushes to main, deletions and force anywhere in the repo', () => {
  blocked('B2', 'git push origin main', { cwd: W });
  blocked('B2', 'git push origin main', { cwd: M });
  blocked('B2', 'git push origin HEAD:main', { cwd: W });
  blocked('B2', 'git push origin feat/x:refs/heads/main', { cwd: W });
  blocked('B2', 'git push', { cwd: M, branch: 'main' });
  blocked('B2', 'git push origin HEAD', { cwd: M, branch: 'main' });
  blocked('B2', 'git push origin :feat/old', { cwd: W });
  blocked('B2', 'git push --delete origin feat/old', { cwd: W });
  blocked('B2', 'git push --all', { cwd: W });
  blocked('B2', 'git push --force origin feat/12-x', { cwd: W });
  blocked('B2', 'git push -uf origin feat/12-x', { cwd: W });
  blocked('B2', 'git push origin +feat/12-x', { cwd: W });
  blocked('B2', 'git push --force-with-lease', { cwd: root });
});

test('B2 allows feature-branch pushes', () => {
  allowed('git push -u origin feat/12-x', { cwd: W });
  allowed('git push', { cwd: W, branch: 'feat/12-x' });
  allowed('git push -u origin harness/tighten-b9', { cwd: H, branch: 'harness/tighten-b9' });
  allowed('git push --follow-tags origin fix/3-y', { cwd: W });
});

test('B3 blocks direct GitHub writes, including nested ones', () => {
  for (const c of [
    'gh pr create --title x --body y', 'gh issue create -t x', 'gh pr merge 3 --squash', 'gh issue comment 2 -b hi',
    'gh repo delete jcarva/x --yes', 'gh release create v1', 'gh api repos/a/b/issues -f title=x',
    'gh api -X PATCH repos/a/b', `sh -c "gh pr edit 2 --body x"`, 'gh ssh-key add k.pub', 'gh label create harness',
  ]) blocked('B3', c);
});

test('B3 allows reads and the gh-write script', () => {
  for (const c of ['gh pr list --state open', 'gh pr view 3 --json body', 'gh issue view 2', 'gh run list', 'gh api repos/a/b/pulls',
    'node harness/scripts/gh-write.mjs pr create --head feat/3-x --title t --body-file b.md --cycle LM-001']) allowed(c);
});

test('B4 blocks hook and signing bypasses', () => {
  for (const [c, cwd] of [
    ['git commit --no-verify -m "feat: x"', W], ['git commit -nm "feat: x"', W], ['git commit -n -m "feat: x"', W],
    ['git push --no-verify origin feat/x', W], ['git commit --no-gpg-sign -m "feat: x"', W],
    ['git -c core.hooksPath=/dev/null commit -m "feat: x"', W], ['git -c commit.gpgsign=false commit -m "feat: x"', W],
    ['git config core.hooksPath .husky/_', M], ['git config --unset core.hooksPath', M], ['git config core.hooksPath x', root],
    ['git config user.email other@example.com', W], ['git config commit.gpgsign false', M], ['git config gpg.format openpgp', W],
    ['git config user.email lead@example.com', M],
    ['GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0=x git commit -m "feat: x"', W],
  ]) blocked('B4', c, { cwd });
});

test('B4 allows reading config and harmless config changes', () => {
  allowed('git config --get core.hooksPath', { cwd: M });
  allowed('git config core.hooksPath', { cwd: M });
  allowed('git config user.email', { cwd: W });
  allowed('git config pull.rebase true', { cwd: W });
});

test('B5 blocks secret files through the shell, allows .env.example', () => {
  for (const c of ['cat .env', 'cat app/.env.local', 'source .env', 'grep KEY ./.env.production', 'echo X=1 >> .env', 'cp .env /tmp/x',
    'cat android/app/upload.keystore', 'base64 AuthKey_X.p8', 'cat google-services.json', 'keytool -list -keystore release.jks', 'cat credentials.json']) blocked('B5', c);
  for (const c of ['cat .env.example', 'cp .env.example .env.example.bak', 'ls -a', 'printenv HOME', 'cat app.json', 'cat docs/credentials-howto.md']) allowed(c);
});

test('B8 keeps read-only roles read-only', () => {
  for (const agent of ['reviewer', 'security-reviewer']) {
    for (const c of ['git diff origin/main...HEAD', 'git log --oneline -5', 'grep -rn TODO src', 'npm audit --omit=dev', 'npm run lint', 'npm run doctor', 'npx eslint src', 'npx expo-doctor', 'cat package.json | jq .dependencies']) allowed(c, { cwd: W, agent });
    for (const c of ['git commit -m "fix: x"', 'git push origin feat/x', 'git branch -D feat/x', 'rm src/a.ts', 'echo x > src/a.ts', "sed -i 's/a/b/' src/a.ts", 'npm install left-pad', 'npx eslint --fix src', 'find . -delete', 'node scripts/x.mjs', 'npx expo install expo-camera', 'eas build:list']) blocked('B8', c, { cwd: W, agent });
  }
});

test('B8 release may ship but not build; builders may build but not commit, write through gh, or spend EAS builds', () => {
  for (const c of ['git add -A', 'git commit -m "feat: x (#3)"', 'git push -u origin feat/3-x', 'node harness/scripts/gh-write.mjs pr create --head feat/3-x --title t --body-file b --cycle LM-001', 'node harness/scripts/cycle.mjs move LM-001 in-review --pr 4']) allowed(c, { cwd: W, agent: 'release' });
  allowed('npm run verify', { cwd: W, agent: 'release' });
  for (const c of ['npm install left-pad', 'node -e "1"', 'rm -rf node_modules', 'echo x > src/a.ts']) blocked('B8', c, { cwd: W, agent: 'release' });
  for (const agent of ['implementer', 'tester']) {
    for (const c of ['npm ci', 'npm run verify', 'npx jest src/domain', 'npx expo install expo-camera', 'npx expo prebuild --clean', 'git add src', 'git diff', 'mkdir -p src/domain', 'eas build:list --limit 3', 'npx eas whoami']) allowed(c, { cwd: W, agent });
    for (const c of ['git commit -m "feat: x"', 'git push origin feat/x', 'gh pr merge 3', 'gh pr view 3 --web', 'eas build --platform android', 'npx eas-cli build -p ios', 'eas init']) blocked('B8', c, { cwd: W, agent });
  }
  blocked('B8', 'ls', { agent: 'general-purpose' });
  allowed('git commit -m "feat: x"', { cwd: W }); // the lead
});

test('B9 subagents never write protected paths or the main checkout through the shell', () => {
  for (const agent of ['implementer', 'tester']) {
    for (const c of [
      'echo x > harness/hooks/guard-bash.mjs', "sed -i 's/deny/allow/' .claude/settings.json", 'cp /tmp/x config/guard.json',
      'tee CLAUDE.md < /tmp/x', 'rm -f .github/workflows/ci.yml', 'mv harness/x.mjs src/x.mjs', 'touch .claude/agents/new.md',
      'git rm -q config/guard.json', 'chmod +x harness/git-hooks/pre-commit', `echo x > ${M}/src/a.ts`, `cp a.ts ${M}/src/`,
    ]) blocked('B9', c, { cwd: W, agent });
    for (const c of ['echo x > src/a.ts', "sed -i 's/a/b/' src/a.ts", 'mkdir -p src/domain', 'npm test > /tmp/out.txt', `echo x > ${M}/.claude/state/notes.txt`, 'rm -f src/old.ts']) {
      allowed(c, { cwd: W, agent });
    }
  }
  allowed('echo x > harness/hooks/guard-bash.mjs', { cwd: H }); // the lead in a harness worktree (W5 covers its Write tool)
});

test('B10 blocks outward-facing EAS commands for everyone, including the lead', () => {
  for (const c of [
    'eas submit -p android', 'npx eas-cli submit --latest', 'eas update --branch production -m x', 'eas credentials',
    'eas build --profile production --platform android', 'eas build -p ios -e production', 'eas build --auto-submit', 'eas secret:create --name X',
    'eas env:create --name X', 'eas channel:edit production --branch x', 'eas workflow:run deploy.yml',
  ]) {
    blocked('B10', c, { cwd: M });
    blocked('B10', c, { cwd: W, agent: 'implementer' });
  }
  for (const c of ['eas build:list', 'eas whoami', 'eas build --profile preview --platform android', 'eas build:view 123']) allowed(c, { cwd: M });
});
