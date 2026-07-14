/**
 * Non-destructive: upserts a single login user into the `users` collection in
 * MongoDB. Does NOT touch any other collection (students, applications, etc.).
 * Usage: tsx src/createUser.ts
 * Reads SEED_OFFICER_* from .env for the credentials.
 */
import { connectMongo, disconnectMongo } from './db/mongoose';
import { UserModel } from './db/models';
import { env } from './config/env';
import { hashPassword } from './utils/auth';
import { makeId, nowIso } from './utils/ids';
import { logger } from './config/logger';

async function main() {
  await connectMongo();
  const email = env.seed.email.toLowerCase();
  const passwordHash = await hashPassword(env.seed.password);
  const now = nowIso();

  const existing = await UserModel.findOne({ email }).lean();
  if (existing) {
    await UserModel.updateOne(
      { email },
      { $set: { passwordHash, name: env.seed.name, role: 'internship_cell', updatedAt: now } },
    );
    logger.info(`Officer user updated: ${email}`);
  } else {
    await UserModel.create({
      id: makeId('usr'),
      email,
      name: env.seed.name,
      role: 'internship_cell',
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });
    logger.info(`Officer user created: ${email}`);
  }
  logger.info(`Login -> ${email} / ${env.seed.password}`);
  await disconnectMongo();
  process.exit(0);
}

main().catch((err) => {
  logger.error('createUser failed', { err });
  process.exit(1);
});
