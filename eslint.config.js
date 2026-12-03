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

// Test code never ships: nothing under src/ or app/ may import from test/ (LM-023). ESLint
// replaces a rule's options per matching block, so this zone is also listed in the domain block.
const TEST_CODE_ZONE = {
  target: ['./src', './app'],
  from: './test',
  message: 'test code never ships: src/ and app/ must not import from test/.',
};

const RENDER_RULES = 'test/support/render is deterministic (seeded)';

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
    // Policy: test support (test/) is imported only from test/ and from test files under src/
    // (they are not bundled). Non-test files under src/ and every file under app/, test files
    // included, must never import it: Expo Router bundles all of app/.
    files: ['src/**/*.{ts,tsx,js,jsx,mjs,cjs}'],
    ignores: ['**/*.test.{ts,tsx,js,jsx,mjs,cjs}'],
    rules: {
      'import/no-restricted-paths': ['error', { zones: [TEST_CODE_ZONE] }],
    },
  },
  {
    files: ['app/**/*.{ts,tsx,js,jsx,mjs,cjs}'],
    rules: {
      'import/no-restricted-paths': ['error', { zones: [TEST_CODE_ZONE] }],
    },
  },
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
            TEST_CODE_ZONE,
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
  {
    // The synthetic page renderer must be reproducible: no clock, no unseeded randomness.
    files: ['test/support/render/**/*.ts'],
    ignores: ['test/support/render/**/*.test.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'Date', message: `${RENDER_RULES}: no clock.` },
        { name: 'performance', message: `${RENDER_RULES}: no clock.` },
        { name: 'crypto', message: `${RENDER_RULES}: use the seeded generator in rng.ts.` },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='Math'][property.name='random']",
          message: `${RENDER_RULES}: no Math.random; use the seeded generator in rng.ts.`,
        },
        {
          selector: "MemberExpression[object.name='Math'][computed=true]",
          message: `${RENDER_RULES}: no computed access on Math; use Math.name directly.`,
        },
        {
          selector: "*:not(MemberExpression) > Identifier[name='Math']",
          message: `${RENDER_RULES}: use Math only as Math.<name>; no destructuring (Math.random is banned).`,
        },
      ],
    },
  },
  {
    // The design tokens module is plain TypeScript: it imports only files of its own folder
    // (no react, react-native, expo-*, no @/ alias). Hand-off for LM-002: ESLint replaces a
    // rule's options per block, so a `no-restricted-imports` block for all of src/** must
    // compose with this one, not override it.
    files: ['src/ui/theme/tokens.ts', 'src/ui/theme/color.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\./)|(^|/)\\.\\.(/|$)',
              message: 'The design tokens module imports only from its own folder (R-DS-39).',
            },
          ],
        },
      ],
      // Dynamic imports and require() would bypass the import patterns above.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportExpression',
          message: 'The design tokens module uses static imports only (R-DS-39).',
        },
        {
          selector: "CallExpression[callee.name='require']",
          message: 'The design tokens module uses static imports only (R-DS-39).',
        },
      ],
    },
  },
]);
