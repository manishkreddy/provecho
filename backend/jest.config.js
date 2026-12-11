module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '..',
  moduleDirectories: ['node_modules', '<rootDir>/backend/node_modules'],
  testMatch: ['<rootDir>/tests/backend/**/*.spec.ts'],
  transform: {
    '^.+\\.(t|j)s$': ['<rootDir>/backend/node_modules/ts-jest', { tsconfig: '<rootDir>/tests/backend/tsconfig.json' }],
  },
  testEnvironment: 'node',
};
