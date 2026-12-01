import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validate, frontmatter } from '../scripts/validate-config.mjs';
import { root as REAL } from './helpers.mjs';

// A copy of the real configuration in a temp root, so each test can break one thing.
function fixture() {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'validate-'));
  for (const d of ['config', '.claude', 'harness', 'docs']) fs.cpSync(path.join(REAL, d), path.join(r, d), { recursive: true, filter: (p) => !p.includes(`${path.sep}state${path.sep}`) && !p.endsWith('settings.local.json') });
  for (const f of ['README.md', 'CLAUDE.md']) if (fs.existsSync(path.join(REAL, f))) fs.copyFileSync(path.join(REAL, f), path.join(r, f));
  return r;
}
const ids = (r) => validate(r).problems.map((p) => p.slice(1, 3));
const edit = (r, f, fn) => fs.writeFileSync(path.join(r, f), fn(fs.readFileSync(path.join(r, f), 'utf8')));

test('the real configuration is valid', () => {
  assert.deepEqual(validate(REAL).problems, []);
});

test('V1 agents: wrong name, unknown model, per-agent hooks, missing role mapping', () => {
  const r = fixture();
  edit(r, '.claude/agents/reviewer.md', (t) => t.replace('model: opus', 'model: gpt').replace('name: reviewer', 'name: critic').replace('---\nYou', 'hooks: x\n---\nYou'));
  fs.writeFileSync(path.join(r, '.claude/agents/designer.md'), '---\nname: designer\ndescription: d\ntools: Read\nmodel: sonnet\n---\nx\n');
  const p = validate(r).problems.join('\n');
  for (const re of [/name "critic"/, /model "gpt"/, /per-agent hooks/, /no write scope for "designer"/, /no command role for "designer"/]) assert.match(p, re);
});

test('V2 skills: a name that clashes with a built-in command is rejected', () => {
  const r = fixture();
  fs.renameSync(path.join(r, '.claude/skills/publish'), path.join(r, '.claude/skills/ship'));
  edit(r, '.claude/skills/ship/SKILL.md', (t) => t.replace('name: publish', 'name: ship'));
  assert.match(validate(r).problems.join('\n'), /"ship" clashes with a built-in command/);
});

test('V2 skills: name must match the folder', () => {
  const r = fixture();
  edit(r, '.claude/skills/publish/SKILL.md', (t) => t.replace('name: publish', 'name: deploy'));
  assert.ok(ids(r).includes('V2'));
});

test('V3 settings: attribution must be empty, hook files must exist under harness/hooks/', () => {
  const r = fixture();
  edit(r, '.claude/settings.json', (t) => t.replace('"commit": ""', '"commit": "Co-Authored-By: x"').replace('guard-write.mjs', 'guard-gone.mjs').replace('harness/hooks/subagent-stop.mjs', '.claude/state/x/subagent-stop.mjs'));
  const p = validate(r).problems.join('\n');
  assert.match(p, /attribution/);
  assert.match(p, /hook file missing: harness\/hooks\/guard-gone\.mjs/);
  assert.match(p, /SubagentStop hook must run a file under harness\/hooks\//);
});

test('V5 a declared rule without a test is reported', () => {
  const r = fixture();
  const id = String.fromCharCode(90) + '-9'; // built at run time, so this test file doesn't "name" it
  edit(r, 'harness/hooks/guard-write.mjs', (t) => t.replace('//   W4', `//   ${id} a new rule nobody tested\n//   W4`));
  assert.match(validate(r).problems.join('\n'), new RegExp(`rule ${id} is declared`));
});

test('V6 config must have its keys, valid patterns and every protected path', () => {
  const r = fixture();
  edit(r, 'config/guard.json', (t) => t.replace('"🤖",', '"🤖(",'));
  edit(r, 'config/project.json', (t) => t.replace('"wipLimit": 3,', '').replace('"harness/**", ', ''));
  const p = validate(r).problems.join('\n');
  assert.match(p, /invalid pattern 🤖\(/); assert.match(p, /missing "wipLimit"/); assert.match(p, /protectedPaths must include "harness\/\*\*"/);
});

test('V6 ghReads.repos: owner/repo or owner/* entries pass, anything else is reported', () => {
  const ok = fixture();
  assert.ok(!validate(ok).problems.some((x) => x.includes('ghReads')), 'the shipped config passes');
  const bad = fixture();
  edit(bad, 'config/project.json', (t) => t.replace('"repos": ["actions/*", "expo/*"]', '"repos": ["*", "a/b/c"]'));
  assert.match(validate(bad).problems.join('\n'), /ghReads\.repos must be a list/);
});

test('V7 broken internal links are reported; code spans and URLs are ignored', () => {
  const r = fixture();
  fs.writeFileSync(path.join(r, 'docs/x.md'), '[ok](README.md) [web](https://example.com) `[not](a-link.md)` ``s[`x`](\'b\')`` [bad](missing.md)\n');
  const p = validate(r).problems.filter((x) => x.includes('docs/x.md'));
  assert.equal(p.length, 1); assert.match(p[0], /missing\.md/);
});

test('frontmatter parser', () => {
  assert.deepEqual(frontmatter('---\nname: a\nmodel: opus\n---\nbody'), { name: 'a', model: 'opus' });
  assert.equal(frontmatter('no frontmatter'), null);
});
