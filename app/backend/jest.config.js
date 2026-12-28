const path = require('path');

module.exports = {
  testEnvironment: 'node',
  rootDir: __dirname,
  roots: ['<rootDir>/src', '<rootDir>/../tests'],
  testMatch: ['**/tests/**/*.test.js'],
  moduleNameMapper: {
    '^supertest$': '<rootDir>/node_modules/supertest',
    '^bcryptjs$': '<rootDir>/node_modules/bcryptjs',
    '^jsonwebtoken$': '<rootDir>/node_modules/jsonwebtoken',
    '^pg$': '<rootDir>/node_modules/pg',
  },
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/server.js',
  ],
  coverageDirectory: path.join(__dirname, 'coverage'),
  coverageReporters: ['text', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
    },
  },
  clearMocks: true,
  verbose: true,
};
