import 'dotenv/config';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { connectDB } from '../config/db.js';
import { seedAdminAccount } from '../services/adminSeedService.js';

async function main() {
  await connectDB();

  let name = (process.env.SUPER_ADMIN_NAME || process.env.ADMIN_NAME || '').trim();
  let email = (process.env.SUPER_ADMIN_EMAIL || process.env.ADMIN_EMAIL || '').trim();
  let password = process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '';

  if (!email || !password) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!name) {
        name =
          (await rl.question('Super Admin Name (default: Sahulat Admin): ')).trim() ||
          'Sahulat Admin';
      }
      if (!email) {
        email = (await rl.question('Super Admin Email: ')).trim();
      }
      if (!password) {
        password = await rl.question('Super Admin Password (min 8 chars): ');
      }
    } finally {
      rl.close();
    }
  }

  const result = await seedAdminAccount({
    name: name || 'Sahulat Admin',
    email,
    password
  });

  if (result.created) {
    console.log(`Admin initialized successfully: ${result.user.email}`);
  } else {
    console.log(result.reason || 'Admin already initialized in database.');
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('Admin initialization failed:', err.message);
  process.exit(1);
});
