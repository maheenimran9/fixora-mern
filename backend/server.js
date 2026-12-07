import dotenv from 'dotenv';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { connectDB, isMongoConnected, getDbDiagnostics } from './config/db.js';
import { seedAdminFromEnv } from './services/adminSeedService.js';
import { seedDefaultCatalogIfEmpty } from './services/catalogSeedService.js';
import { seedDataPackSampleIfEmpty } from './services/dataPackSeedService.js';
import authRoutes, { rbacRouter } from './routes/authRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { initSocketServer, isSocketServerActive } from './sockets/socketServer.js';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION
);

// A stray rejected promise must never take the whole function down (that is what shows up as
// Vercel's "500 FUNCTION_INVOCATION_FAILED" page). Log it and keep serving.
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason?.stack || reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err?.stack || err);
});

// Load local .env file only outside serverless runtimes (Vercel injects env vars directly)
if (!IS_SERVERLESS) {
  dotenv.config();
}

// Vercel's filesystem is read-only everywhere outside /tmp
if (IS_SERVERLESS && !process.env.AUTH_DB_PATH) {
  process.env.AUTH_DB_PATH = path.join(os.tmpdir(), 'sahulat-auth-db.json');
}

function parseOrigins(input) {
  if (!input) return [];
  const list = Array.isArray(input) ? input : String(input).split(',');
  return list
    .map((o) => String(o || '').trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function matchesOriginPattern(origin, pattern) {
  if (pattern === '*') return true;
  if (pattern === origin) return true;
  if (pattern.includes('*')) {
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`, 'i').test(origin);
  }
  return false;
}

function createCorsMiddleware(initialOrigins = []) {
  let explicitOrigins = initialOrigins;
  const hasExplicitConfig = explicitOrigins.length > 0;
  if (hasExplicitConfig && String(process.env.ALLOW_VERCEL_PREVIEWS || '').toLowerCase() === 'true') {
    explicitOrigins = [...explicitOrigins, 'https://*.vercel.app'];
  }
  const allowAll = !hasExplicitConfig || explicitOrigins.includes('*');
  const allowPatterns = hasExplicitConfig
    ? [...new Set([...explicitOrigins, 'http://localhost:5173', 'http://localhost:3000'])]
    : [];

  return (req, res, next) => {
    const rawOrigin = req.headers.origin;
    const origin = rawOrigin ? String(rawOrigin).trim().replace(/\/+$/, '') : '';
    const isAllowed =
      Boolean(origin) &&
      (allowAll || allowPatterns.some((pattern) => matchesOriginPattern(origin, pattern)));

    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', rawOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization,X-Requested-With,Idempotency-Key'
      );
    }

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  };
}

let seedPromise = null;
let lastInitError = '';

/**
 * Runs on every API request. connectDB() is cheap once connected (and reconnects when a frozen
 * serverless instance wakes up with a dead socket). Seeding runs once per instance and is shared
 * by concurrent first requests.
 */
export async function ensureBackendInitialized() {
  await connectDB();
  if (!seedPromise) {
    seedPromise = (async () => {
      const t0 = Date.now();
      for (const [name, fn] of [
        ['Admin', seedAdminFromEnv],
        ['Catalog', seedDefaultCatalogIfEmpty],
        ['Data pack sample', seedDataPackSampleIfEmpty]
      ]) {
        try {
          await fn();
        } catch (seedErr) {
          // A concurrent cold start may have seeded the same rows already; never block requests.
          console.error(`${name} seed skipped:`, seedErr?.message || seedErr);
        }
      }
      console.log(`Seeding finished in ${Date.now() - t0}ms`);
    })();
  }
  await seedPromise;
  lastInitError = '';
}

export function createBackendApp({
  corsOrigin,
  lazyInit = false,
  includeRootRoute = false
} = {}) {
  const app = express();
  app.set('trust proxy', 1);

  const explicitOrigins = [
    ...parseOrigins(corsOrigin),
    ...parseOrigins(process.env.CORS_ORIGINS),
    ...parseOrigins(process.env.FRONTEND_URL),
    ...parseOrigins(process.env.CLIENT_URL)
  ];

  app.use(createCorsMiddleware(explicitOrigins));
  app.use(express.json({ limit: '150kb' }));
  app.use(cookieParser());

  // Root landing endpoint for standalone / Vercel backend deployments
  if (includeRootRoute) {
    app.get('/', (_req, res) => {
      return res.status(200).json({
        success: true,
        service: 'Sahulat Marketplace REST API',
        health: '/api/health',
        timestamp: new Date().toISOString()
      });
    });
  }

  // API responses are live data: never let a browser or CDN cache them.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Health never depends on a successful init so it can always explain what is wrong.
  app.get('/api/health', async (_req, res) => {
    let ready = true;
    try {
      await ensureBackendInitialized();
    } catch (err) {
      ready = false;
      lastInitError = err?.message || String(err);
    }
    const db = getDbDiagnostics();
    const has = (k) => Boolean(String(process.env[k] || '').trim());
    return res.status(ready ? 200 : 503).json({
      success: ready,
      service: 'sahulat-api',
      storage: db.mode,
      persistent: db.persistent,
      warning: db.warning,
      realtime: isSocketServerActive() ? 'socket.io' : 'rest-polling',
      serverless: IS_SERVERLESS,
      node: process.version,
      initError: ready ? null : lastInitError,
      dbError: db.lastError,
      env: {
        MONGODB_URI: has('MONGODB_URI'),
        JWT_SECRET: has('JWT_SECRET') || has('JWT_ACCESS_SECRET'),
        JWT_REFRESH_SECRET: has('JWT_REFRESH_SECRET'),
        CORS_ORIGINS: has('CORS_ORIGINS') || has('FRONTEND_URL') || has('CLIENT_URL'),
        SUPER_ADMIN_EMAIL: has('SUPER_ADMIN_EMAIL'),
        SUPER_ADMIN_PASSWORD: has('SUPER_ADMIN_PASSWORD'),
        SEED_DEMO_PASSWORD: has('SEED_DEMO_PASSWORD')
      },
      timestamp: new Date().toISOString()
    });
  });

  // Initialise (connect + seed) lazily on API requests. Failures answer as JSON 503 *with CORS
  // headers* (the cors middleware above already ran) instead of crashing the function.
  if (lazyInit) {
    app.use('/api', async (_req, res, next) => {
      try {
        await ensureBackendInitialized();
        return next();
      } catch (err) {
        lastInitError = err?.message || String(err);
        console.error('Backend initialization error:', lastInitError);
        return res.status(503).json({
          success: false,
          message: err?.expose
            ? err.message
            : 'Backend is starting up or its database is unreachable. Please retry in a few seconds.'
        });
      }
    });
  }

  // Auth, RBAC, Admin, Booking, Wallet & Notification REST API routes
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

export async function createBackendServer({ corsOrigin, includeRootRoute = false } = {}) {
  await ensureBackendInitialized();

  const explicitOrigins = [
    ...parseOrigins(corsOrigin),
    ...parseOrigins(process.env.CORS_ORIGINS),
    ...parseOrigins(process.env.FRONTEND_URL),
    ...parseOrigins(process.env.CLIENT_URL)
  ];

  const app = createBackendApp({ corsOrigin, lazyInit: false, includeRootRoute });
  const httpServer = http.createServer(app);
  const io = await initSocketServer(httpServer, { allowedOrigins: explicitOrigins });

  return { app, httpServer, io };
}

// Default export for Vercel zero-config Express preset AND api/index.js re-export
const serverlessApp = createBackendApp({ lazyInit: true, includeRootRoute: true });
export default serverlessApp;

// Allow running backend standalone (`node server.js` inside ./backend) — never listen on Vercel
const currentFile = fileURLToPath(import.meta.url);
if (!IS_SERVERLESS && process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  const PORT = Number(process.env.PORT) || 5000;
  createBackendServer({
    corsOrigin: process.env.CORS_ORIGINS || process.env.FRONTEND_URL || process.env.CLIENT_URL,
    includeRootRoute: true
  })
    .then(({ httpServer }) => {
      httpServer.listen(PORT, '0.0.0.0', () => {
        console.log(`Sahulat REST backend API listening on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Sahulat backend:', err);
      process.exit(1);
    });
}
