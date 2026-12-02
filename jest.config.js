const moduleNameMapper = { '^@/(.*)$': '<rootDir>/src/$1' };

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'node',
      preset: 'jest-expo/node',
      moduleNameMapper,
      testMatch: ['<rootDir>/src/domain/**/*.test.ts', '<rootDir>/test/**/*.test.ts'],
    },
    {
      displayName: 'app',
      preset: 'jest-expo',
      moduleNameMapper,
      testMatch: ['<rootDir>/src/**/*.test.ts?(x)'],
      testPathIgnorePatterns: ['/node_modules/', '<rootDir>/src/domain/'],
    },
  ],
};
