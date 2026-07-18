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
    console.log('No DB connection');
    return;
  }
  
  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    const name = col.name;
    const docById = await db.collection(name).findOne({ id: 'adv_5b2a76333713' });
    const docByOid = mongoose.Types.ObjectId.isValid('adv_5b2a76333713')
      ? await db.collection(name).findOne({ _id: new mongoose.Types.ObjectId('adv_5b2a76333713') })
      : null;
      
    if (docById || docByOid) {
      console.log(`Found in collection "${name}":`, { docById, docByOid });
    }
  }
  
  await mongoose.disconnect();
}

main().catch(console.error);
