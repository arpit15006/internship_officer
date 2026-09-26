import type { User } from '@icmp/shared';
import type { UserRepository } from '../types';
import { UserModel } from '../../db/models';
import { nowIso } from '../../utils/ids';
import { clean, exactRegex } from './helpers';
import { aggregateCollection } from '../../utils/compatibility';

export const mongoUserRepo: UserRepository = {
  async findByEmail(email) {
    const list = await aggregateCollection('users');
    const rx = exactRegex(email);
    // A deleted account keeps its row, so deleting a user and creating another
    // with the same address leaves two. Prefer the live one — otherwise which
    // is returned is arbitrary, and the deleted row would refuse the
    // replacement account at login.
    const matches = list.filter((u) => rx.test(u.email));
    const doc = matches.find((u) => (u as { isDeleted?: boolean }).isDeleted !== true) ?? matches[0];
    return doc ? clean<User>(doc) : null;
  },

  async findById(id) {
    const list = await aggregateCollection('users');
    const doc = list.find((u) => u.id === id);
    return doc ? clean<User>(doc) : null;
  },

  async updatePassword(id, passwordHash) {
    const doc = await UserModel.findOneAndUpdate(
      { id },
      { $set: { passwordHash, updatedAt: nowIso() } },
      { new: true },
    ).lean();
    return doc ? clean<User>(doc) : null;
  },

  // Stamp the sign-in. Deliberately narrow: one field, on the caller's own row,
  // in a collection the Admin portal owns — the same self-scoped exception the
  // password change already makes. `updatedAt` is left alone on purpose, since
  // signing in is not an edit to the account and Admin sorts on it.
  async recordLogin(id) {
    await UserModel.updateOne({ id }, { $set: { lastLoginAt: nowIso() } });
  },
};
