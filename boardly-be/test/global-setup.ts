import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { loadTestEnv } from './load-test-env';

export default function globalSetup(): void {
  loadTestEnv();
  execSync('npm run migration:run', {
    cwd: resolve(__dirname, '..'),
    stdio: 'inherit',
    env: process.env, // data-source.ts reads these, and dotenv won't override them
  });
}