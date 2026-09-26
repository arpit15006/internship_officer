import type { User } from '@icmp/shared';
import type { UserRepository } from '../types';
import { mutateCollection, readCollection } from '../jsonStore';
import { nowIso } from '../../utils/ids';

const COLLECTION = 'users';

export const jsonUserRepo: UserRepository = {
  async findByEmail(email) {
    const users = await readCollection<User>(COLLECTION);
    return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
  },

  async findById(id) {
    const users = await readCollection<User>(COLLECTION);
    return users.find((u) => u.id === id) ?? null;
  },

  async updatePassword(id, passwordHash) {
    return mutateCollection<User, User | null>(COLLECTION, (users) => {
      const idx = users.findIndex((u) => u.id === id);
      if (idx === -1) return { data: users, result: null };
      users[idx] = { ...users[idx], passwordHash, updatedAt: nowIso() };
      return { data: users, result: users[idx] };
    });
  },

  async recordLogin(id) {
    await mutateCollection<User, void>(COLLECTION, (users) => {
      const idx = users.findIndex((u) => u.id === id);
      if (idx === -1) return { data: users, result: undefined };
      users[idx] = { ...users[idx], lastLoginAt: nowIso() };
      return { data: users, result: undefined };
    });
  },
};
