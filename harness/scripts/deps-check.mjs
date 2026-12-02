#!/usr/bin/env node
// Dependency denylist (privacy R-PV-3, AC-PV-2; gamification AC-GM-31): no data-sending SDK in the app.
//   D1 no dependency declared in package.json matches config/guard.json deniedDependencies
//   D2 no package in package-lock.json (direct or transitive) matches deniedDependencies
// Usage (CI and local): node harness/scripts/deps-check.mjs [--root <dir>]
// Fails closed: a missing or unreadable package.json, lockfile or denylist is a problem, not a pass.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig } from '../lib/hook-io.mjs';
import { globToRegExp } from '../lib/patterns.mjs';

const SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];

/** Pure check. `pkg`: parsed package.json; `lock`: parsed package-lock.json; `globs`: denylist. */
export function depsProblems({ pkg, lock, globs }) {
  if (!Array.isArray(globs) || globs.length === 0) return ['[D1] config/guard.json has no deniedDependencies list'];
  const res = globs.map((g) => globToRegExp(g, 'i'));
  const denied = (name) => res.some((re) => re.test(name));
  const problems = [];
  // D1
  for (const section of SECTIONS) {
    for (const name of Object.keys(pkg?.[section] ?? {})) {
      if (denied(name)) problems.push(`[D1] package.json ${section} has "${name}", which is on the denylist (data-sending SDK; needs an ADR first, privacy R-PV-3)`);
    }
  }
  // D2
  if (!lock?.packages || typeof lock.packages !== 'object') {
    problems.push('[D2] package-lock.json has no "packages" map; run npm install with lockfileVersion 3');
  } else {
    const seen = new Set();
    for (const key of Object.keys(lock.packages)) {
      if (!key) continue; // the root project
      const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
      if (seen.has(name) || !denied(name)) continue;
      seen.add(name);
      problems.push(`[D2] package-lock.json includes "${name}" (at ${key}), which is on the denylist; find which dependency pulls it in (npm ls ${name})`);
    }
  }
  return problems;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function main(argv = process.argv.slice(2)) {
  const i = argv.indexOf('--root');
  const root = i >= 0 ? path.resolve(argv[i + 1]) : ROOT;
  let problems;
  try {
    const globs = loadConfig('guard', ROOT).deniedDependencies;
    problems = depsProblems({ pkg: readJson(path.join(root, 'package.json')), lock: readJson(path.join(root, 'package-lock.json')), globs });
  } catch (e) {
    problems = [`[D1] could not run the dependency check: ${e.message}`];
  }
  if (problems.length) {
    console.error(`✖ deps-check: ${problems.length} problem(s)`);
    for (const p of problems) console.error(`  - ${p}`);
    return 1;
  }
  console.log('✔ deps-check: no denied dependencies');
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main());
