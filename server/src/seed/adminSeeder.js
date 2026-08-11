import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import User from '../models/User.js';

async function seedAdmin() {
  await connectDB();
  try {
    const existing = await User.findOne({ email: env.admin.email });

    if (existing) {
      console.log(`Admin account already exists for ${env.admin.email}. Skipping.`);
      return;
    }

    await User.create({
      fullName: env.admin.name,
      email: env.admin.email,
      phone: env.admin.phone,
      password: env.admin.password,
      role: 'admin',
      isVerified: true,
      isActive: true,
    });

    console.log(`Admin account created successfully: ${env.admin.email}`);
    console.log('You can now log in with this account on the admin panel.');
  } catch (error) {
    console.error('Failed to seed admin account:', error.message);
  } finally {
    await mongoose.connection.close();
    process.exit(0);
  }
}

seedAdmin();
