// Guard patterns: AI attribution, secret file names and secret shapes (values from config/guard.json).
import { loadConfig } from './hook-io.mjs';

/** Glob to RegExp: `**` (any depth, including zero), `*` (one segment), everything else literal. */
export function globToRegExp(glob, flags = '') {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else re += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, flags);
}

export const matchGlob = (glob, p) => globToRegExp(glob).test(p);
export const matchAny = (globs, p) => globs.some((g) => matchGlob(g, p));

/** Compile config/guard.json into matchers. */
export function compile(guard) {
  return {
    attribution: guard.attribution.map((src) => ({ src, re: new RegExp(src, 'imu') })),
    secretFiles: guard.secretFiles.map((g) => globToRegExp(g, 'i')),
    secretFileExceptions: (guard.secretFileExceptions ?? []).map((g) => globToRegExp(g, 'i')),
  };
}

export const loadRules = (root) => compile(loadConfig('guard', root));

/** AI-attribution hits in a commit message, PR or issue text. */
export function findAttribution(rules, text) {
  const hits = [];
  if (!text) return hits;
  for (const { src, re } of rules.attribution) {
    const m = re.exec(text);
    if (m) hits.push({ pattern: src, match: m[0].trim() });
  }
  return hits;
}

/** True when a repo-relative path names a secret file (keystores, env files, service credentials). */
export function isSecretFile(rules, repoRelPath) {
  const p = repoRelPath.split('\\').join('/').replace(/^\.\//, '');
  if (rules.secretFileExceptions.some((re) => re.test(p))) return false;
  return rules.secretFiles.some((re) => re.test(p));
}

/** Shapes of credentials that must never be written anywhere (W4, G1, CI-3). */
export const SECRET_SHAPES = [
  { name: 'private key block', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/ },
  { name: 'GitHub token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/ },
  { name: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'OpenAI-style API key', re: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/ },
  { name: 'AWS access key id', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: 'Slack token', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'Expo access token', re: /\bEXPO_TOKEN\s*[=:]\s*['"]?[A-Za-z0-9_-]{30,}/ },
];

export function findSecrets(text) {
  return text ? SECRET_SHAPES.filter((s) => s.re.test(text)).map((s) => s.name) : [];
}
