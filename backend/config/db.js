import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';

// Fail fast if MongoDB is unreachable instead of hanging request handlers
mongoose.set('bufferCommands', false);

function getDbFilePath() {
  return process.env.AUTH_DB_PATH || '/tmp/sahulat-users.json';
}

function isLocalMongoUri(uri) {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/i.test(String(uri || '').trim());
}

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION
);

let initialized = false;
let usingMongo = false;
let reconnectPromise = null;
let lastDbError = '';
let store = {
  users: [],
  bookings: [],
  notifications: [],
  categories: [],
  services: [],
  transactions: [],
  bookingReceipts: [],
  activityLogs: [],
  reviews: [],
  counters: {}
};
let lastLoadedMtimeMs = 0;
let writeQueue = Promise.resolve();
let walletMutex = Promise.resolve();

export function runWithWalletLock(fn) {
  const run = walletMutex.then(fn, fn);
  walletMutex = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function persistFallbackStore() {
  const filePath = getDbFilePath();
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(store, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
  try {
    const stats = await fs.stat(filePath);
    lastLoadedMtimeMs = stats.mtimeMs;
  } catch {
    // Ignore stat errors
  }
}

async function loadFallbackStoreFromDisk() {
  const filePath = getDbFilePath();
  try {
    const stats = await fs.stat(filePath);
    if (stats.mtimeMs === lastLoadedMtimeMs && initialized) {
      return;
    }
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    store = {
      users: Array.isArray(parsed?.users) ? parsed.users : [],
      bookings: Array.isArray(parsed?.bookings) ? parsed.bookings : [],
      notifications: Array.isArray(parsed?.notifications) ? parsed.notifications : [],
      categories: Array.isArray(parsed?.categories) ? parsed.categories : [],
      services: Array.isArray(parsed?.services) ? parsed.services : [],
      transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
      bookingReceipts: Array.isArray(parsed?.bookingReceipts) ? parsed.bookingReceipts : [],
      activityLogs: Array.isArray(parsed?.activityLogs) ? parsed.activityLogs : [],
      reviews: Array.isArray(parsed?.reviews) ? parsed.reviews : [],
      counters:
        parsed?.counters && typeof parsed.counters === 'object' ? parsed.counters : {}
    };
    lastLoadedMtimeMs = stats.mtimeMs;
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Failed to read local store, initializing empty store.');
    }
    store = {
      users: [],
      bookings: [],
      notifications: [],
      categories: [],
      services: [],
      transactions: [],
      bookingReceipts: [],
      activityLogs: [],
      reviews: [],
      counters: {}
    };
    await persistFallbackStore();
  }
}

function readMongoUri() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  const isPlaceholder =
    !mongoUri ||
    mongoUri.includes('<username>') ||
    mongoUri.includes('<user>') ||
    mongoUri.includes('<password>');
  return isPlaceholder ? '' : mongoUri;
}

function dbUnavailable(message) {
  const err = new Error(message);
  err.statusCode = 503;
  err.expose = true;
  return err;
}

async function connectMongoOnce(mongoUri) {
  const isLocal = isLocalMongoUri(mongoUri);
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: isLocal ? 1500 : 8000,
    connectTimeoutMS: isLocal ? 1500 : 8000,
    maxPoolSize: IS_SERVERLESS ? 5 : 10,
    retryWrites: true
  });
}

let connectInFlight = null;
let failedUntil = 0;
let failedError = null;

// One shared attempt for concurrent first requests, and a short negative cache so a dead
// database answers fast (503) instead of making every request wait for its own timeout.
export async function connectDB() {
  if (initialized) {
    await ensureDbConnection();
    return;
  }
  if (failedError && Date.now() < failedUntil) throw failedError;
  if (!connectInFlight) {
    connectInFlight = connectDBOnce()
      .then(() => {
        failedError = null;
      })
      .catch((err) => {
        failedError = err;
        failedUntil = Date.now() + 4000;
        throw err;
      })
      .finally(() => {
        connectInFlight = null;
      });
  }
  await connectInFlight;
}

async function connectDBOnce() {
  const mongoUri = readMongoUri();

  if (mongoUri) {
    const isLocal = isLocalMongoUri(mongoUri);
    const attempts = IS_SERVERLESS ? 2 : 1;
    for (let i = 1; i <= attempts; i += 1) {
      try {
        await connectMongoOnce(mongoUri);
        usingMongo = true;
        initialized = true;
        lastDbError = '';
        console.log('Connected to MongoDB via Mongoose.');
        return;
      } catch (err) {
        lastDbError = err?.message || String(err);
        try {
          await mongoose.disconnect();
        } catch {
          // Ignore cleanup errors on failed connect
        }
      }
    }
    if (IS_SERVERLESS) {
      // Never fall back to a per-instance /tmp store on Vercel: every cold start would
      // see a different (empty) database and users, bookings and payments would "vanish".
      throw dbUnavailable(
        `Cannot reach MongoDB (${lastDbError}). Check MONGODB_URI and Atlas Network Access (allow 0.0.0.0/0).`
      );
    }
    console.log(
      isLocal
        ? `Local MongoDB not running — using local persistent JSON store at ${getDbFilePath()}`
        : `MongoDB unreachable (${lastDbError}) — falling back to local persistent JSON store at ${getDbFilePath()}`
    );
  } else {
    console.log(`MONGODB_URI not configured — using local persistent JSON store at ${getDbFilePath()}`);
  }

  await loadFallbackStoreFromDisk();
  usingMongo = false;
  initialized = true;
}

/**
 * Call at the start of every API request. In MongoDB mode it makes sure the connection is
 * alive (serverless instances are frozen and Atlas drops idle sockets) and reconnects if not.
 * It NEVER switches to the JSON store mid-flight.
 */
export async function ensureDbConnection() {
  if (!initialized) return connectDB();
  if (!usingMongo) {
    await loadFallbackStoreFromDisk();
    return undefined;
  }
  if (mongoose.connection.readyState === 1) return undefined;

  if (!reconnectPromise && failedError && Date.now() < failedUntil) throw failedError;
  if (!reconnectPromise) {
    const mongoUri = readMongoUri();
    reconnectPromise = (async () => {
      // readyState 2 = connecting: give the driver's own auto-reconnect a moment first
      for (let i = 0; i < 20 && mongoose.connection.readyState === 2; i += 1) {
        await new Promise((r) => setTimeout(r, 250));
      }
      if (mongoose.connection.readyState === 1) { failedError = null; return; }
      try {
        await mongoose.disconnect();
      } catch {
        // ignore
      }
      let lastErr;
      for (let i = 0; i < 2; i += 1) {
        try {
          await connectMongoOnce(mongoUri);
          lastDbError = '';
          failedError = null;
          return;
        } catch (err) {
          lastErr = err;
        }
      }
      lastDbError = lastErr?.message || String(lastErr);
      failedError = dbUnavailable(`Database connection lost (${lastDbError}). Please retry in a few seconds.`);
      failedUntil = Date.now() + 4000;
      throw failedError;
    })().finally(() => {
      reconnectPromise = null;
    });
  }
  await reconnectPromise;
  return undefined;
}

/** Storage MODE (not momentary socket state): true once the app committed to MongoDB. */
export function isMongoConnected() {
  return usingMongo;
}

export function getDbDiagnostics() {
  const uriSet = Boolean(readMongoUri());
  return {
    mode: usingMongo ? 'mongodb' : 'local-json-store',
    mongoUriConfigured: uriSet,
    mongoReadyState: mongoose.connection.readyState,
    initialized,
    lastError: lastDbError || null,
    persistent: usingMongo || !IS_SERVERLESS,
    warning:
      IS_SERVERLESS && !usingMongo
        ? uriSet
          ? 'MongoDB is configured but not connected. Data cannot be served.'
          : 'MONGODB_URI is not set: on Vercel the temporary store resets constantly, so users, bookings and payments will NOT persist.'
        : null
  };
}

export function getUsersCollection() {
  return store.users;
}

export function getBookingsCollection() {
  return store.bookings;
}

export function getNotificationsCollection() {
  return store.notifications;
}

export function getCategoriesCollection() {
  return store.categories;
}

export function getServicesCollection() {
  return store.services;
}

export function getTransactionsCollection() {
  return store.transactions;
}

export function getBookingReceiptsCollection() {
  return store.bookingReceipts;
}

export function getActivityLogsCollection() {
  return store.activityLogs;
}

export function getReviewsCollection() {
  return store.reviews;
}

export function getCountersMap() {
  return store.counters;
}

export function schedulePersist() {
  writeQueue = writeQueue
    .then(() => persistFallbackStore())
    .catch((err) => {
      console.error('Store persistence error:', err.message);
    });
  return writeQueue;
}
