import { db } from './db';

export async function seedDatabase() {
  console.log('[Seed] Seeding InsureCore synthetic users, products, policies, claims...');
  db.reset();
  console.log(`[Seed] Seeded ${db.users.size} users, ${db.products.size} products, ${db.policies.size} policies, ${db.claims.size} claims, and ${db.settlements.size} settlements.`);
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}
