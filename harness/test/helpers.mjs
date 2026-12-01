import { compile } from '../lib/patterns.mjs';
import { ROOT, loadConfig } from '../lib/hook-io.mjs';

// Real config files, so the tests also guard the shipped patterns.
export const cfg = loadConfig('project');
export const rules = compile(loadConfig('guard'));
export const root = ROOT;
export const M = ROOT;                                              // the main checkout
export const W = `${ROOT}/${cfg.worktreesDir}/feat-12-x`;           // an item worktree
export const H = `${ROOT}/${cfg.worktreesDir}/harness-tighten-b9`;  // a harness worktree

// Secret-shaped strings are assembled at run time so this file never contains one literally.
export const fakeSecret = {
  github: ['gh', 'p_', 'a'.repeat(36)].join(''),
  anthropic: ['sk-', 'ant-', 'b'.repeat(40)].join(''),
  aws: ['AK', 'IA', 'ABCDEFGHIJKLMNOP'].join(''),
  pem: ['-----BEGIN ', 'OPENSSH PRIVATE KEY-----'].join(''),
  google: ['AI', 'za', 'C'.repeat(35)].join(''),
};
