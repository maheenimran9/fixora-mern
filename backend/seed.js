import 'dotenv/config';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { connectDB } from './config/db.js';
import { ensureDefaultCatalog } from './services/catalogSeedService.js';
import { seedAdminAccount } from './services/adminSeedService.js';
import { seedDataPackSampleIfEmpty } from './services/dataPackSeedService.js';
import { INITIAL_CUSTOMER_DEMO_WALLET } from './models/User.js';

/**
 * Standalone CLI database seeder for Sahulat (FemHack 2026 x Sahulat).
 * Reads passwords from environment variables (or prompts interactively) so no
 * plaintext credentials are ever hardcoded in source control.
 *
 * Usage:
 *   SUPER_ADMIN_PASSWORD="..." SEED_DEMO_PASSWORD="..." node backend/seed.js
 */

async function main() {
  await connectDB();

  const catalogResult = await ensureDefaultCatalog();
  console.log(
    `[Seed] Service catalog ready (${catalogResult?.categoriesCount ?? 'default'} categories, ${catalogResult?.servicesCount ?? 'default'} services).`
  );

  let adminName = (process.env.SUPER_ADMIN_NAME || 'Maheen Imran').trim();
  let adminEmail = (process.env.SUPER_ADMIN_EMAIL || 'maheen@sahulat.pk').trim().toLowerCase();
  let adminPassword = process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '';
  let demoPassword = process.env.SEED_DEMO_PASSWORD || '';

  if (!adminPassword || !demoPassword) {
    if (!input.isTTY) {
      throw new Error(
        'Missing SUPER_ADMIN_PASSWORD or SEED_DEMO_PASSWORD environment variables for non-interactive seeding.'
      );
    }
    const rl = readline.createInterface({ input, output });
    try {
      if (!adminPassword) {
        adminPassword = (await rl.question(`Super Admin (${adminEmail}) password (min 8 chars): `)).trim();
      }
      if (!demoPassword) {
        demoPassword = (await rl.question('Demo accounts password (Customer/Providers, min 8 chars): ')).trim();
      }
    } finally {
      rl.close();
    }
  }

  if (adminPassword.length < 8) {
    throw new Error('SUPER_ADMIN_PASSWORD must be at least 8 characters long.');
  }
  if (demoPassword.length < 8) {
    throw new Error('SEED_DEMO_PASSWORD must be at least 8 characters long.');
  }

  const adminResult = await seedAdminAccount({
    name: adminName,
    email: adminEmail,
    password: adminPassword
  });

  console.log(
    adminResult.created
      ? `[Seed] Created Super Admin: ${adminResult.user.name} <${adminResult.user.email}>`
      : `[Seed] Super Admin skipped: ${adminResult.reason || 'already exists'}`
  );

  process.env.SEED_DEMO_PASSWORD = demoPassword;
  const sampleResult = await seedDataPackSampleIfEmpty();
  console.log(
    sampleResult.seeded
      ? `[Seed] Seeded Sahulat Data Pack sample (${sampleResult.providers} providers, ${sampleResult.customers} customers, ${sampleResult.bookings} bookings).`
      : `[Seed] Sample data skipped: ${sampleResult.reason}`
  );

  console.log(
    `[Seed] Done. Customer accounts start with Rs. ${INITIAL_CUSTOMER_DEMO_WALLET.toLocaleString()} simulated demo wallet credit.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('[Seed] Failed:', err.message);
  process.exit(1);
});
