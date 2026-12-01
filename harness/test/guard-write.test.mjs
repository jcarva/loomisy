import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateWrite } from '../hooks/guard-write.mjs';
import { cfg, rules, root, M, W, H, fakeSecret } from './helpers.mjs';

const write = (file_path, agentType, { content = 'ok', published = true } = {}) =>
  evaluateWrite({ toolName: 'Write', toolInput: { file_path, content }, agentType, root, cfg, rules, published });
const ok = (v) => assert.equal(v, null, v?.reason);
const blocked = (rule, v) => { assert.ok(v, `expected ${rule}`); assert.equal(v.rule, rule, v.reason); };

test('W3 limits each role to its scope inside a worktree; unknown subagents cannot write', () => {
  ok(write(`${W}/docs/specs/capture.md`, 'analyst'));
  ok(write(`${W}/docs/backlog/LM-004-camera.md`, 'analyst'));
  blocked('W3', write(`${W}/src/a.ts`, 'analyst'));
  ok(write(`${W}/docs/adr/0006-x.md`, 'architect'));
  ok(write(`${W}/docs/cycles/LM-001/plan.md`, 'architect'));
  blocked('W3', write(`${W}/docs/cycles/LM-001/verify.md`, 'architect'));
  ok(write(`${W}/src/domain/construction.ts`, 'implementer'));
  ok(write(`${W}/app/(tabs)/index.tsx`, 'implementer'));
  blocked('W3', write(`${W}/docs/cycles/LM-001/review.md`, 'implementer'));
  blocked('W3', write(`${W}/docs/backlog/LM-004-camera.md`, 'implementer'));
  ok(write(`${W}/src/domain/score.test.ts`, 'tester'));
  ok(write(`${W}/.maestro/draw-step.yaml`, 'tester'));
  ok(write(`${W}/test/fixtures/faces/f01.json`, 'tester'));
  ok(write(`${W}/docs/cycles/LM-001/verify.md`, 'tester', { content: 'Result: PASS' }));
  blocked('W3', write(`${W}/src/domain/score.ts`, 'tester'));
  for (const ro of ['reviewer', 'security-reviewer', 'general-purpose', 'Explore']) blocked('W3', write(`${W}/docs/x.md`, ro));
  blocked('W3', write(`${W}/src/a.ts`, 'release'));
  blocked('W3', write('/tmp/elsewhere.txt', 'implementer'));
  ok(write('/tmp/elsewhere.txt')); // the lead, outside the repo (scratchpad, memory)
});

test('W4 blocks credential-shaped content and secret files anywhere', () => {
  for (const s of Object.values(fakeSecret)) blocked('W4', write(`${W}/docs/notes.md`, undefined, { content: `token: ${s}` }));
  blocked('W4', write(`${W}/android/app/upload.keystore`, 'implementer'));
  blocked('W4', write(`${M}/.env.local`, undefined, { published: false }));
  blocked('W4', write(`${W}/google-services.json`, undefined));
  ok(write(`${W}/.env.example`, 'implementer', { content: 'EXPO_PUBLIC_FLAG=1' }));
  ok(write(`${W}/docs/notes.md`, undefined, { content: 'set the EXPO_TOKEN secret in CI' }));
});

test('W5 protected harness paths: never for subagents; the lead only in a harness worktree', () => {
  for (const p of ['CLAUDE.md', '.claude/settings.json', '.claude/agents/tester.md', 'harness/hooks/guard-bash.mjs', 'config/guard.json', '.github/workflows/ci.yml']) {
    for (const agent of ['implementer', 'tester', 'analyst', 'architect']) blocked('W5', write(`${W}/${p}`, agent));
    blocked('W5', write(`${H}/${p}`, 'implementer'));
    blocked('W5', write(`${W}/${p}`)); // the lead, in an item worktree
    ok(write(`${H}/${p}`));            // the lead, in a harness worktree
  }
  ok(write(`${H}/docs/adr/0006-tighten-b9.md`)); // an ADR may come with a harness change
});

test('W6 the main checkout mirrors main once published; runtime state and release drafts are fine', () => {
  blocked('W6', write(`${M}/src/a.ts`));
  blocked('W6', write(`${M}/docs/specs/x.md`));
  blocked('W6', write(`${M}/docs/specs/x.md`, 'analyst'));
  blocked('W6', write(`${M}/src/a.ts`, 'implementer'));
  ok(write(`${M}/.claude/state/cycles/LM-001.json`));
  ok(write(`${M}/.claude/state/pr/LM-001.md`, 'release', { content: 'Closes #3' }));
  blocked('W6', write(`${M}/.claude/state/cycles/LM-001.json`, 'implementer'));
  // bootstrap: before the default branch is published, the lead writes the main checkout directly
  ok(write(`${M}/src/a.ts`, undefined, { published: false }));
  ok(write(`${M}/harness/hooks/guard-bash.mjs`, undefined, { published: false }));
  blocked('W5', write(`${M}/harness/hooks/guard-bash.mjs`, 'implementer', { published: false }));
});

test('missing target path fails closed', () => {
  blocked('E1', evaluateWrite({ toolName: 'Write', toolInput: {}, root, cfg, rules, published: true }));
});
