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
    const doc = list.find((u) => rx.test(u.email));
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
};
