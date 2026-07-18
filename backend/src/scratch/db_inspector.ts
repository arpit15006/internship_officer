import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const mongoUri = process.env.MONGODB_URI || '';
const dbName = process.env.MONGODB_DB_NAME || 'parul_internship_system';

async function main() {
  console.log('Connecting to:', mongoUri, 'dbName:', dbName);
  await mongoose.connect(mongoUri, { dbName });
  const db = mongoose.connection.db;
  if (!db) {
    console.log('No connection');
    process.exit(1);
  }

  const collections = await db.listCollections().toArray();
  console.log('Collections in database:', collections.map(c => c.name));

  for (const col of collections) {
    const count = await db.collection(col.name).countDocuments();
    const doc = await db.collection(col.name).findOne({});
    console.log(`Collection: ${col.name} (count: ${count})`);
    console.log(JSON.stringify(doc, null, 2));
    console.log('-----------------------------------');
  }

  await mongoose.disconnect();
}

main().catch(console.error);
