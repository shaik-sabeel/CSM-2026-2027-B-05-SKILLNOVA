import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./test/global-setup.js'],
    // One database, so test files must not run at the same time.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret',
      // High so normal tests never hit it; rate-limit.test.js sets its own.
      AUTH_RATE_LIMIT: '1000',
      API_RATE_LIMIT: '100000',
      AI_RATE_LIMIT: '100000',
      FEEDBACK_RATE_LIMIT: '100000',
      APP_URL: 'http://app.test',
      // Nothing listens here, so the real AI client sees an outage.
      PYTHON_AI_URL: 'http://127.0.0.1:9',
      DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgresql://skillnova@127.0.0.1:5435/skillnova_test',
    },
  },
});
