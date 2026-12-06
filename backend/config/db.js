import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';

const DB_FILE_PATH = process.env.AUTH_DB_PATH || '/tmp/sahulat-users.json';

let initialized = false;
let usingMongo = false;
let store = {
  users: [],
  bookings: [],
  notifications: [],
  categories: [],
  services: [],
  transactions: [],
  bookingReceipts: [],
  activityLogs: [],
  counters: {}
};
let lastLoadedMtimeMs = 0;
let writeQueue = Promise.resolve();

async function persistFallbackStore() {
  const dir = path.dirname(DB_FILE_PATH);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${DB_FILE_PATH}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(store, null, 2), 'utf8');
  await fs.rename(tempPath, DB_FILE_PATH);
  try {
    const stats = await fs.stat(DB_FILE_PATH);
    lastLoadedMtimeMs = stats.mtimeMs;
  } catch {
    // Ignore stat errors
  }
}

async function loadFallbackStoreFromDisk() {
  try {
    const stats = await fs.stat(DB_FILE_PATH);
    if (stats.mtimeMs === lastLoadedMtimeMs && initialized) {
      return;
    }
    const raw = await fs.readFile(DB_FILE_PATH, 'utf8');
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
      counters: {}
    };
    await persistFallbackStore();
  }
}

export async function connectDB() {
  if (initialized) {
    if (!usingMongo) {
      await loadFallbackStoreFromDisk();
    }
    return;
  }

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000
      });
      usingMongo = true;
      initialized = true;
      console.log('Connected to MongoDB via Mongoose.');
      return;
    } catch (err) {
      console.error('MongoDB connection failed, falling back to local store:', err.message);
    }
  }

  await loadFallbackStoreFromDisk();
  usingMongo = false;
  initialized = true;
}

export function isMongoConnected() {
  return usingMongo && mongoose.connection.readyState === 1;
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
