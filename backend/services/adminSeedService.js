import bcrypt from 'bcryptjs';
import { UserModel, sanitizeUser } from '../models/User.js';

export async function seedAdminAccount({ name, email, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');
  const cleanName = String(name || 'Sahulat Admin').trim();

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('A valid SUPER_ADMIN_EMAIL is required to initialize the Admin account.');
  }
  if (rawPassword.length < 8) {
    throw new Error('SUPER_ADMIN_PASSWORD must be at least 8 characters.');
  }

  // Create initial Admin only if one does not already exist
  const existingAdminCount = await UserModel.countByRole('Admin');
  if (existingAdminCount > 0) {
    return {
      created: false,
      reason: 'An Admin account already exists in the database.'
    };
  }

  const existingEmailUser = await UserModel.findByEmail(cleanEmail);
  if (existingEmailUser) {
    throw new Error(
      `Cannot initialize Admin: email ${cleanEmail} is already registered.`
    );
  }

  const hashedPassword = await bcrypt.hash(rawPassword, 10);
  const adminUser = await UserModel.create({
    name: cleanName,
    email: cleanEmail,
    phone: '',
    password: hashedPassword,
    role: 'Admin',
    isEmailVerified: true
  });

  return { created: true, user: sanitizeUser(adminUser) };
}

export async function seedAdminFromEnv() {
  const email = (
    process.env.SUPER_ADMIN_EMAIL ||
    process.env.ADMIN_EMAIL ||
    ''
  ).trim();
  const password =
    process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '';
  const name = (
    process.env.SUPER_ADMIN_NAME ||
    process.env.ADMIN_NAME ||
    'Sahulat Admin'
  ).trim();

  if (!email || !password) {
    return null;
  }

  try {
    const result = await seedAdminAccount({ name, email, password });
    if (result.created) {
      console.log(`Initialized initial Admin account in database for ${result.user.email}.`);
    }
    return result;
  } catch (err) {
    console.log(`Skipped SUPER_ADMIN env initialization: ${err.message}`);
    return null;
  }
}
