const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

const PURITY = 'src/domain is pure (R-DET-1)';

const restrictedGlobals = [
  ['Date', 'no clock; inject time as an argument'],
  ['Intl', 'no locale-dependent behaviour'],
  ['fetch', 'no I/O'],
  ['XMLHttpRequest', 'no I/O'],
  ['WebSocket', 'no I/O'],
  ['EventSource', 'no I/O'],
  ['performance', 'no clock; inject time as an argument'],
  ['setTimeout', 'no timers'],
  ['setInterval', 'no timers'],
  ['requestAnimationFrame', 'no timers'],
  ['process', 'no environment access'],
  ['globalThis', 'no global state'],
  ['window', 'no platform globals'],
  ['navigator', 'no platform globals'],
  ['crypto', 'no randomness; inject it as an argument'],
  ['console', 'no logging'],
  ['localStorage', 'no storage'],
  ['global', 'no global state'],
  ['self', 'no global state'],
  ['eval', 'no dynamic code'],
  ['Function', 'no dynamic code'],
  ['Temporal', 'no clock; inject time as an argument'],
  ['setImmediate', 'no timers'],
  ['queueMicrotask', 'no timers'],
  ['Buffer', 'no Node globals'],
  ['__dirname', 'no Node globals'],
  ['__filename', 'no Node globals'],
].map(([name, why]) => ({ name, message: `${PURITY}: ${why}.` }));

module.exports = defineConfig([
  globalIgnores([
    'harness/**',
    '.claude/**',
    'config/**',
    '.github/**',
    'docs/**',
    '.worktrees/**',
    'dist/**',
    '.expo/**',
    'android/**',
    'ios/**',
    'coverage/**',
  ]),
  expoConfig,
  prettierConfig,
  {
    // Domain purity (R-DET-1). Covers every script extension, so a .js file cannot slip in.
    // LM-002 hand-off: ESLint replaces a rule's option array, it does not merge it. When a later
    // rule adds restricted imports, globals or syntax for src/domain, compose them from the shared
    // constants below (and the ones above); do not redefine the arrays in another config block.
    files: ['src/domain/**/*.{ts,tsx,js,jsx,mjs,cjs}'],
    ignores: ['src/domain/**/*.test.{ts,tsx,js,jsx,mjs,cjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\.{1,2}/)',
              message: `${PURITY}: import only relative files inside src/domain/ (no packages, Node built-ins or the @/ alias).`,
            },
          ],
        },
      ],
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/domain',
              from: './',
              except: ['./src/domain'],
              message: `${PURITY}: imports must stay inside src/domain/.`,
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...restrictedGlobals],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='Math'][property.name='random']",
          message: `${PURITY}: no Math.random; inject randomness as an argument.`,
        },
        {
          selector: "MemberExpression[object.name='Math'][computed=true]",
          message: `${PURITY}: no computed access on Math (Math['random']); use Math.name directly.`,
        },
        {
          selector: "*:not(MemberExpression) > Identifier[name='Math']",
          message: `${PURITY}: use Math only as Math.<name>; no aliasing or destructuring (Math.random is banned).`,
        },
        {
          selector: 'JSXElement, JSXFragment',
          message: `${PURITY}: no JSX (it pulls in React); keep UI in src/ui.`,
        },
        {
          selector: 'ImportExpression',
          message: `${PURITY}: no dynamic import().`,
        },
        {
          selector: "CallExpression[callee.name='require']",
          message: `${PURITY}: no require().`,
        },
      ],
    },
  },
]);
