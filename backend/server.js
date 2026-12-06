import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { connectDB } from './config/db.js';
import { seedAdminFromEnv } from './services/adminSeedService.js';
import { seedDefaultCatalogIfEmpty } from './services/catalogSeedService.js';
import authRoutes, { rbacRouter } from './routes/authRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { initSocketServer } from './sockets/socketHandler.js';

function createCorsMiddleware(allowedOrigins = []) {
  const normalizedAllowed = new Set(
    allowedOrigins.filter(Boolean).map((o) => String(o).trim().replace(/\/+$/, ''))
  );

  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && (normalizedAllowed.size === 0 || normalizedAllowed.has(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization,X-Requested-With'
      );
    }

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  };
}

export function createBackendApp({ corsOrigin } = {}) {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = Array.isArray(corsOrigin)
    ? corsOrigin
    : corsOrigin
      ? [corsOrigin]
      : [process.env.FRONTEND_URL, process.env.CLIENT_URL, 'http://localhost:5173', 'http://localhost:3000'].filter(Boolean);

  app.use(createCorsMiddleware(allowedOrigins));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Auth, RBAC, Admin, Booking & Notification API routes
  app.use('/api/auth', authRoutes);
  app.use('/api', adminRoutes);
  app.use('/api', rbacRouter);
  app.use('/api', bookingRoutes);

  // Unknown API endpoints return structured 404 JSON
  app.use('/api', (_req, res) => {
    return res.status(404).json({
      success: false,
      message: 'API endpoint not found.'
    });
  });

  app.use(errorHandler);
  return app;
}

export async function createBackendServer({ corsOrigin } = {}) {
  await connectDB();
  await seedAdminFromEnv();
  await seedDefaultCatalogIfEmpty();

  const effectiveOrigin =
    corsOrigin || process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173';
  const app = createBackendApp({ corsOrigin: effectiveOrigin });
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer, { corsOrigin: effectiveOrigin });

  return { app, httpServer, io };
}

// Allow running backend standalone (`node backend/server.js`)
const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  const PORT = Number(process.env.PORT) || 5000;
  createBackendServer({
    corsOrigin: process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173'
  })
    .then(({ httpServer }) => {
      httpServer.listen(PORT, '0.0.0.0', () => {
        console.log(`Sahulat backend API + Socket.IO listening on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Sahulat backend:', err);
      process.exit(1);
    });
}
