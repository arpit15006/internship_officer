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
  const cells = await db.collection('cells').find({}).toArray();
  console.log("All cells in DB:", cells.map(c => ({ id: c.id, name: c.name, officerId: c.officerId, loginId: c.loginId, departments: c.departments })));
  await mongoose.disconnect();
}

main().catch(console.error);
