module.exports = {
  testEnvironment: 'jsdom',
  setupFiles: ['fake-indexeddb/auto', '<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  transform: {
    '^.+\\.jsx?$': 'babel-jest'
  }
};
