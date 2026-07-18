import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const mongoUri = process.env.MONGODB_URI || '';
const dbName = process.env.MONGODB_DB_NAME || 'parul_internship_system';

async function main() {
  await mongoose.connect(mongoUri, { dbName });
  const db = mongoose.connection.db;
  if (!db) return;
  const users = await db.collection('users').find({}).toArray();
  console.log("All users in DB:", users.map(u => ({ id: u.id, email: u.email, role: u.role, department: u.department })));
  await mongoose.disconnect();
}

main().catch(console.error);
