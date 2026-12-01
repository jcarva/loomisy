import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitCommand, commandOf, parseGit } from '../lib/shell.mjs';

const words = (cmd) => splitCommand(cmd).map((s) => s.words);

test('splits on operators and keeps quoted text together', () => {
  assert.deepEqual(words(`cd a && git commit -m "feat: x; y" || echo 'no && way' ; ls | wc -l`), [
    ['cd', 'a'], ['git', 'commit', '-m', 'feat: x; y'], ['echo', 'no && way'], ['ls'], ['wc', '-l'],
  ]);
});

test('attaches heredoc bodies to the segment that declared them', () => {
  const segs = splitCommand(`git commit -F - <<'EOF'\nfeat: a\n\nbody line\nEOF\ngit log -1`);
  assert.deepEqual(segs[0].words, ['git', 'commit', '-F', '-']);
  assert.equal(segs[0].heredocs[0], 'feat: a\n\nbody line');
  assert.deepEqual(segs[1].words, ['git', 'log', '-1']);
});

test('records redirect targets and drops fd numbers', () => {
  const [s] = splitCommand('echo hi > out/CLAUDE.md 2>&1');
  assert.deepEqual(s.words, ['echo', 'hi']);
  assert.deepEqual(s.redirects, ['out/CLAUDE.md']);
});

test('commandOf strips env assignments and wrappers', () => {
  assert.deepEqual(commandOf(['HUSKY=0', 'env', 'A=1', 'git', 'status']), { env: { HUSKY: '0', A: '1' }, argv: ['git', 'status'] });
});

test('parseGit reads -C, -c and the subcommand', () => {
  assert.deepEqual(parseGit(['git', '-C', 'p', '-c', 'x.y=1', '--no-pager', 'push', 'origin', 'b']), {
    C: ['p'], configs: ['x.y=1'], sub: 'push', args: ['origin', 'b'],
  });
  assert.equal(parseGit(['gitk']), null);
});
