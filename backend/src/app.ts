import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { globalLimiter } from './middleware/rateLimit';
import { csrfGuard } from './middleware/csrf';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import apiRoutes from './routes';
import { contextStore } from './utils/compatibility';
import { invalidateApplications } from './repositories/mongo/applicationRepo';

export function createApp() {
  const app = express();

  // Behind the Next.js proxy — trust the first hop for correct client IPs.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      // Officer (Next.js) origin + Student Portal (Vite) origins for the
      // student-authenticated application routes.
      origin: [env.frontendOrigin, ...env.studentOrigins],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Setup AsyncLocalStorage context store for MongoDB compatibility queries
  app.use((req, res, next) => {
    contextStore.run({ req }, next);
  });

  // Writes made here must show at once in the shared applications copy
  // (applicationRepo). Drop it when a write request starts, and again when it
  // ends, in case a read rebuilt it from the old data in between.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      invalidateApplications();
      res.on('finish', invalidateApplications);
    }
    next();
  });

  // Health check (unauthenticated).
  app.get('/api/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok' } });
  });

  // Reject cross-site state-changing requests before any handler runs. Must sit
  // after cookieParser (so the session is already resolvable for logging) and
  // before the routers.
  app.use('/api', csrfGuard);

  // Global rate limit on the API surface.
  app.use('/api', globalLimiter);
  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
