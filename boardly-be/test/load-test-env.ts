import { config } from 'dotenv';
import { resolve } from 'node:path';

export function loadTestEnv(): void {
  config({ path: resolve(__dirname, '..', '.env.test'), override: true, quiet: true });

  // Safety net: these tests wipe tables
  if (!process.env.DB_NAME?.endsWith('_test')) {
    throw new Error(
      `Refusing to run e2e tests on "${process.env.DB_NAME}". The database name must end with _test.`,
    );
  }
}