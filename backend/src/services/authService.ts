import type { ChangePasswordInput, LoginInput, SafeUser } from '@icmp/shared';
import { repos } from '../repositories';
import {
  hashPassword,
  signAccessToken,
  signRefreshToken,
  toSafeUser,
  verifyPassword,
} from '../utils/auth';
import { AppError, NotFoundError, UnauthorizedError } from '../utils/errors';
import { recordAudit } from './auditService';
import type { ActorContext } from './context';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function login(
  input: LoginInput,
  ip: string,
): Promise<{ user: SafeUser; tokens: AuthTokens }> {
  const user = await repos.users.findByEmail(input.email);
  // Constant-ish failure path — same generic message whether the email exists or not.
  //
  // isDeleted and status are checked here, not only role: this portal used to
  // admit a deleted or suspended officer as long as the password still matched,
  // while the other three portals all refused one. Removing an officer from
  // Admin has to end their access everywhere.
  if (!user || user.isDeleted) {
    throw new UnauthorizedError('Invalid email or password');
  }
  if (user.status && user.status !== 'active') {
    throw new UnauthorizedError('Invalid email or password');
  }
  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }
  // Only officers may hold a session here. The users collection is shared with
  // three other portals, so without this a valid admin/coordinator/student
  // credential minted a TEC cookie — inert (every route needs internship_cell),
  // but it should not authenticate at all. The three sibling portals all filter
  // role at login; this brings TEC in line. Same generic message, so it is not
  // an account-role oracle.
  if (user.role !== 'internship_cell') {
    throw new UnauthorizedError('Invalid email or password');
  }

  const tokens: AuthTokens = {
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user),
  };

  // Admin's User Management reads this column. Nothing here used to write it,
  // so every officer read "Never" no matter how often they signed in.
  await repos.users.recordLogin(user.id);

  await recordAudit({
    actor: { userId: user.id, userName: user.name, ip },
    action: 'AUTH_LOGIN',
    entity: 'auth',
    entityId: user.id,
  });

  return { user: toSafeUser(user), tokens };
}

export async function refresh(userId: string): Promise<AuthTokens> {
  const user = await repos.users.findById(userId);
  if (!user) throw new UnauthorizedError('Session expired');
  return {
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user),
  };
}

export async function me(userId: string): Promise<SafeUser> {
  const user = await repos.users.findById(userId);
  if (!user) throw new NotFoundError('User');
  return toSafeUser(user);
}

export async function logout(actor: ActorContext): Promise<void> {
  await recordAudit({
    actor,
    action: 'AUTH_LOGOUT',
    entity: 'auth',
    entityId: actor.userId,
  });
}

export async function changePassword(
  actor: ActorContext,
  input: ChangePasswordInput,
): Promise<void> {
  const user = await repos.users.findById(actor.userId);
  if (!user) throw new NotFoundError('User');
  const valid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!valid) throw new AppError('Current password is incorrect', 400);
  const hash = await hashPassword(input.newPassword);
  await repos.users.updatePassword(user.id, hash);
}
