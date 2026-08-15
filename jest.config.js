module.exports = {
  testEnvironment: 'jsdom',
  setupFiles: ['fake-indexeddb/auto'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/']
};
