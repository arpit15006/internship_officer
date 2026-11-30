import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { ACCESS_COOKIE, env } from '../config/env';
import { logger } from '../config/logger';
import { verifyAccessToken } from '../utils/auth';

/**
 * Socket.IO server for the Internship Cell Portal.
 *
 * Clients connect and receive `data:changed` events whenever a shared MongoDB
 * collection changes (from ANY of the four portals). The payload names the
 * affected resource so the client can invalidate exactly the right queries.
 *
 * Modular by design: nothing else imports socket.io directly — services and
 * the change-stream watcher call `emitChange()`.
 */
let io: SocketIOServer | null = null;

/** The value of one cookie from a raw Cookie header. */
function readCookie(header: string | undefined, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** How often live sockets are re-checked for an expired token. */
const SWEEP_MS = 60_000;

export function initSocket(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: env.frontendOrigin,
      credentials: true,
    },
  });

  // Signed-in officers only. The socket used to accept anyone who could reach
  // it; the events carry no data, but they still told an outsider when and
  // what the Internship Cell was changing. Same check as requireAuth +
  // requireRole('internship_cell'): the access cookie, valid, right role.
  io.use((socket, next) => {
    const token = readCookie(socket.handshake.headers.cookie, ACCESS_COOKIE);
    if (!token) return next(new Error('unauthorized'));
    try {
      const payload = verifyAccessToken(token) as ReturnType<typeof verifyAccessToken> & { exp?: number };
      if (payload.role !== 'internship_cell') return next(new Error('forbidden'));
      socket.data.exp = payload.exp ?? 0;
      socket.data.userId = payload.sub;
      return next();
    } catch {
      return next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    logger.debug(`socket connected: ${socket.id}`);
    socket.on('disconnect', () => logger.debug(`socket disconnected: ${socket.id}`));
  });

  // A socket outlives the 15-minute access token it was opened with. Drop it
  // when that token expires; the client reconnects with the renewed cookie.
  const sweep = setInterval(() => {
    const now = Math.floor(Date.now() / 1000);
    for (const socket of io?.sockets.sockets.values() ?? []) {
      if (socket.data.exp && socket.data.exp <= now) socket.disconnect(true);
    }
  }, SWEEP_MS);
  sweep.unref();

  logger.info('Socket.IO initialized (path=/socket.io)');
  return io;
}

export interface ChangePayload {
  /** Logical resource affected, e.g. 'applications' | 'advertisements' | 'notifications'. */
  resource: string;
  /** 'insert' | 'update' | 'replace' | 'delete' */
  action: string;
  /** Optional id of the affected document. */
  id?: string;
}

/** Broadcast a change to every connected client. Safe no-op if not initialized. */
export function emitChange(payload: ChangePayload): void {
  io?.emit('data:changed', payload);
}

export function getIo(): SocketIOServer | null {
  return io;
}
