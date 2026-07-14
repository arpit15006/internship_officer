import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../config/logger';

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

export function initSocket(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: env.frontendOrigin,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    logger.debug(`socket connected: ${socket.id}`);
    socket.on('disconnect', () => logger.debug(`socket disconnected: ${socket.id}`));
  });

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
