import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { mongoAdvertisementRepo } from '../repositories/mongo/advertisementRepo';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const mongoUri = process.env.MONGODB_URI || '';
const dbName = process.env.MONGODB_DB_NAME || 'parul_internship_system';

async function main() {
  await mongoose.connect(mongoUri, { dbName });
  console.log("Connected to MongoDB");

  const result = await mongoAdvertisementRepo.findById('adv_5b2a76333713');
  console.log("Repo findById result:", result);

  await mongoose.disconnect();
}

main().catch(console.error);
