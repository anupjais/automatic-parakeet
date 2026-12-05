import { config } from 'dotenv';

const result = config({
  path: '.env.test',
  override: true,
});

if (result.error) {
  throw new Error(`Failed to load test environment: ${result.error.message}`);
}

if (process.env.NODE_ENV !== 'test') {
  throw new Error('Integration tests require NODE_ENV=test.');
}
