// A small POSIX-shell command splitter, good enough for guard decisions (not a full parser).
// It splits on ; && || | & ( ) and newlines, handles quotes, escapes, redirections and heredocs.
// Anything it can't model (eval, sh -c, $(...)) is covered by raw-text checks in the guards
// and, for commits, by the git hooks.

/**
 * @returns {{words: string[], redirects: string[], heredocs: string[]}[]}
 */
export function splitCommand(cmd) {
  const segments = [];
  let seg = newSeg();
  let cur = '';
  let has = false;
  const pending = []; // { delim, seg }
  let i = 0;

  function newSeg() { return { words: [], redirects: [], heredocs: [] }; }
  const pushWord = () => { if (has) { seg.words.push(cur); cur = ''; has = false; } };
  const endSeg = () => { pushWord(); if (seg.words.length || seg.heredocs.length || seg.redirects.length) segments.push(seg); seg = newSeg(); };
  const readWord = (j) => { // unquoted or quoted word starting at j; returns [word, nextIndex]
    let w = '';
    while (j < cmd.length && !/[\s;&|<>()]/.test(cmd[j])) {
      if (cmd[j] === "'" || cmd[j] === '"') {
        const q = cmd[j]; const k = cmd.indexOf(q, j + 1); const e = k < 0 ? cmd.length : k;
        w += cmd.slice(j + 1, e); j = e + 1;
      } else { w += cmd[j]; j++; }
    }
    return [w, j];
  };

  while (i < cmd.length) {
    const c = cmd[i];
    if (c === '\\' && i + 1 < cmd.length) {
      if (cmd[i + 1] === '\n') { i += 2; continue; }
      cur += cmd[i + 1]; has = true; i += 2; continue;
    }
    if (c === "'") {
      const j = cmd.indexOf("'", i + 1); const e = j < 0 ? cmd.length : j;
      cur += cmd.slice(i + 1, e); has = true; i = e + 1; continue;
    }
    if (c === '"') {
      let j = i + 1;
      while (j < cmd.length && cmd[j] !== '"') {
        if (cmd[j] === '\\' && j + 1 < cmd.length && '"\\$`'.includes(cmd[j + 1])) { cur += cmd[j + 1]; j += 2; }
        else { cur += cmd[j]; j++; }
      }
      has = true; i = j + 1; continue;
    }
    if (c === '<' && cmd.startsWith('<<', i) && !cmd.startsWith('<<<', i)) {
      pushWord();
      let j = i + 2;
      if (cmd[j] === '-') j++;
      while (cmd[j] === ' ' || cmd[j] === '\t') j++;
      const [delim, next] = readWord(j);
      pending.push({ delim, seg });
      i = next; continue;
    }
    if (c === '\n') {
      endSeg(); i++;
      while (pending.length) {
        const { delim, seg: owner } = pending.shift();
        const body = [];
        while (i < cmd.length) {
          const nl = cmd.indexOf('\n', i);
          const line = cmd.slice(i, nl < 0 ? cmd.length : nl);
          i = nl < 0 ? cmd.length : nl + 1;
          if (line.replace(/^\t+/, '') === delim) break;
          body.push(line);
        }
        owner.heredocs.push(body.join('\n'));
        if (!segments.includes(owner)) segments.push(owner);
      }
      continue;
    }
    if (c === '>' || (c === '<' && !cmd.startsWith('<<', i))) {
      if (has && /^\d+$/.test(cur)) { cur = ''; has = false; } else pushWord();
      let j = i + 1;
      if (cmd[j] === '>' || cmd[j] === '&' || cmd[j] === '|') j++;
      while (cmd[j] === ' ' || cmd[j] === '\t') j++;
      const [target, next] = readWord(j);
      if (target && !/^\d+$/.test(target) && target !== '-') seg.redirects.push(target);
      i = next; continue;
    }
    if (c === ';' || c === '&' || c === '|' || c === '(' || c === ')') {
      endSeg();
      i += (c === '&' || c === '|') && cmd[i + 1] === c ? 2 : 1;
      continue;
    }
    if (c === ' ' || c === '\t') { pushWord(); i++; continue; }
    cur += c; has = true; i++;
  }
  endSeg();
  // Heredocs never closed (no trailing newline) still belong to their segment.
  for (const { seg: owner } of pending) if (!segments.includes(owner)) segments.push(owner);
  return segments;
}

const WRAPPERS = new Set(['env', 'command', 'exec', 'time', 'nohup', 'sudo', 'nice']);

/** Strip leading VAR=value assignments and wrappers. Returns { env, argv }. */
export function commandOf(words) {
  const env = {};
  let k = 0;
  for (;;) {
    while (k < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[k])) {
      const eq = words[k].indexOf('=');
      env[words[k].slice(0, eq)] = words[k].slice(eq + 1);
      k++;
    }
    if (k < words.length && WRAPPERS.has(base(words[k]))) { k++; while (k < words.length && words[k].startsWith('-')) k++; continue; }
    break;
  }
  return { env, argv: words.slice(k) };
}

export const base = (w = '') => w.split('/').pop();

/**
 * Parse `git [global options] <sub> [args]`.
 * @returns {{ C: string[], configs: string[], sub: string, args: string[] } | null}
 */
export function parseGit(argv) {
  if (base(argv[0]) !== 'git') return null;
  const C = []; const configs = [];
  let k = 1;
  while (k < argv.length && argv[k].startsWith('-')) {
    const a = argv[k];
    if (a === '-C') { C.push(argv[k + 1] ?? ''); k += 2; continue; }
    if (a === '-c') { configs.push(argv[k + 1] ?? ''); k += 2; continue; }
    if (a.startsWith('--git-dir=') || a.startsWith('--work-tree=')) { C.push(a.split('=').slice(1).join('=')); k++; continue; }
    if (a === '--git-dir' || a === '--work-tree') { C.push(argv[k + 1] ?? ''); k += 2; continue; }
    k++;
  }
  return { C, configs, sub: argv[k] ?? '', args: argv.slice(k + 1) };
}
