const appPreset = require('jest-expo/jest-preset');
const nodePreset = require('jest-expo/node/jest-preset');

const moduleNameMapper = { '^@/(.*)$': '<rootDir>/src/$1' };

// The presets only transform some packages inside node_modules. `@formatjs/*` ships ESM only, so it
// joins the preset's allow-list (the first pattern, a negative lookahead on package names).
const withFormatjs = (preset) =>
  preset.transformIgnorePatterns.map((pattern, index) => {
    if (index !== 0) return pattern;
    const changed = pattern.replace('(?!(', '(?!(@formatjs|');
    if (changed === pattern) {
      throw new Error(
        'jest.config.js: the jest-expo transformIgnorePatterns changed shape; update withFormatjs.',
      );
    }
    return changed;
  });

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'node',
      preset: 'jest-expo/node',
      moduleNameMapper,
      transformIgnorePatterns: withFormatjs(nodePreset),
      testMatch: ['<rootDir>/src/domain/**/*.test.ts', '<rootDir>/test/**/*.test.ts'],
    },
    {
      displayName: 'app',
      preset: 'jest-expo',
      moduleNameMapper,
      transformIgnorePatterns: withFormatjs(appPreset),
      testMatch: ['<rootDir>/src/**/*.test.ts?(x)'],
      testPathIgnorePatterns: ['/node_modules/', '<rootDir>/src/domain/'],
    },
  ],
};
