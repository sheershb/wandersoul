import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Run tests sequentially within a file to avoid port conflicts with the test server
    pool: 'forks',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      include: ['src/**/*.js'],
      exclude: ['src/index.js'], // Entry point; tested indirectly
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 70,
        statements: 80
      }
    },
    // Ensure test environment has access to env variables
    env: {
      NODE_ENV: 'test'
    }
  }
});
