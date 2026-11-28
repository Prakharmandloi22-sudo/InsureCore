import { db } from './db';

export async function runMigrations() {
  console.log('[Migration] Checking database schema...');
  // Resets / initializes schema models
  db.reset();
  console.log('[Migration] Database schema tables and constraints initialized successfully.');
}

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migration Error]', err);
      process.exit(1);
    });
}
