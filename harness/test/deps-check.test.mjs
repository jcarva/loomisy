import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { depsProblems, main } from '../scripts/deps-check.mjs';
import { loadConfig, ROOT } from '../lib/hook-io.mjs';

const globs = loadConfig('guard').deniedDependencies;
const lockOf = (...names) => ({ lockfileVersion: 3, packages: { '': {}, ...Object.fromEntries(names.map((n) => [`node_modules/${n}`, { version: '1.0.0' }])) } });
const has = (problems, re) => assert.ok(problems.some((p) => re.test(p)), problems.join('\n') || '(no problems)');

test('D1 a denied package declared in package.json fails the check', () => {
  has(depsProblems({ pkg: { dependencies: { '@sentry/react-native': '1' } }, lock: lockOf(), globs }), /\[D1\] .*dependencies has "@sentry\/react-native"/);
  has(depsProblems({ pkg: { dependencies: { 'expo-notifications': '1' } }, lock: lockOf(), globs }), /\[D1\] .*"expo-notifications"/);
  has(depsProblems({ pkg: { devDependencies: { 'expo-updates': '1' } }, lock: lockOf(), globs }), /\[D1\] package\.json devDependencies has "expo-updates"/);
  has(depsProblems({ pkg: { dependencies: { '@react-native-firebase/analytics': '1' } }, lock: lockOf(), globs }), /\[D1\]/);
  has(depsProblems({ pkg: { dependencies: { 'Mixpanel-React-Native': '1' } }, lock: lockOf(), globs }), /\[D1\]/);
});

test('D1 allowed: ordinary Expo packages, including look-alike names', () => {
  const pkg = { dependencies: { expo: '1', 'expo-router': '1', 'expo-dev-client': '1', 'expo-updates-interface': '1', 'react-native': '1' } };
  assert.deepEqual(depsProblems({ pkg, lock: lockOf('expo', 'expo-updates-interface', 'react'), globs }), []);
});

test('D2 a denied package anywhere in the lockfile fails the check, reported once', () => {
  const lock = lockOf('expo', 'some-lib/node_modules/@bugsnag/js', '@bugsnag/js');
  const problems = depsProblems({ pkg: { dependencies: { expo: '1' } }, lock, globs });
  has(problems, /\[D2\] package-lock\.json includes "@bugsnag\/js"/);
  assert.equal(problems.filter((p) => p.includes('@bugsnag/js')).length, 1);
});

test('D2 allowed: a clean lockfile; a lockfile without a packages map fails closed', () => {
  assert.deepEqual(depsProblems({ pkg: {}, lock: lockOf('jest', 'expo-dev-client'), globs }), []);
  has(depsProblems({ pkg: {}, lock: {}, globs }), /\[D2\] package-lock\.json has no "packages" map/);
});

test('D1 fails closed without a denylist', () => {
  has(depsProblems({ pkg: {}, lock: lockOf(), globs: [] }), /\[D1\] .*no deniedDependencies/);
});

test('the repository itself passes, and a copy with a denied package fails (CLI)', () => {
  assert.equal(main(['--root', ROOT]), 0);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deps-check-'));
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    pkg.dependencies = { ...pkg.dependencies, 'expo-notifications': '1.0.0' };
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg));
    fs.copyFileSync(path.join(ROOT, 'package-lock.json'), path.join(dir, 'package-lock.json'));
    assert.equal(main(['--root', dir]), 1);
    fs.rmSync(path.join(dir, 'package-lock.json'));
    assert.equal(main(['--root', dir]), 1); // missing lockfile: fail closed
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
