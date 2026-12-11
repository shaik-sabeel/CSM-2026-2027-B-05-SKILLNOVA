import { execSync } from 'node:child_process';

// Bring the test database's tables up to date once before all tests.
export default function setup() {
  const url = process.env.TEST_DATABASE_URL || 'postgresql://skillnova@127.0.0.1:5435/skillnova_test';
  if (!/test/.test(url)) throw new Error(`Refusing to run tests against a non-test database: ${url}`);
  execSync('npx prisma migrate deploy', { stdio: 'ignore', env: { ...process.env, DATABASE_URL: url } });
}
