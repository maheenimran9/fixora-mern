import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION
);

function resolveWritableUploadsRoot() {
  const candidates = [
    process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : null,
    IS_SERVERLESS ? path.join(os.tmpdir(), 'sahulat-uploads') : path.resolve(__dirname, '../uploads'),
    path.join(os.tmpdir(), 'sahulat-uploads')
  ].filter(Boolean);

  for (const root of candidates) {
    try {
      fs.mkdirSync(path.resolve(root, 'documents'), { recursive: true });
      fs.mkdirSync(path.resolve(root, 'services'), { recursive: true });
      fs.mkdirSync(path.resolve(root, 'avatars'), { recursive: true });
      return root;
    } catch {
      // Try next writable directory (e.g. /tmp on read-only serverless filesystems)
    }
  }
  return path.join(os.tmpdir(), 'sahulat-uploads');
}

const UPLOADS_ROOT = resolveWritableUploadsRoot();
const DOCUMENTS_DIR = path.resolve(UPLOADS_ROOT, 'documents');
const SERVICES_DIR = path.resolve(UPLOADS_ROOT, 'services');
const AVATARS_DIR = path.resolve(UPLOADS_ROOT, 'avatars');

const DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
]);

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
]);

function makeSafeFilename(originalName, prefix = 'file') {
  const ext = path.extname(String(originalName || '')).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const allowedExt = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.bin';
  return `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${allowedExt}`;
}

export function resolveSafeUploadPath(subdir, filename) {
  const baseDir =
    subdir === 'services'
      ? SERVICES_DIR
      : subdir === 'avatars'
        ? AVATARS_DIR
        : DOCUMENTS_DIR;
  const cleanName = path.basename(String(filename || ''));
  if (!cleanName || cleanName === '.' || cleanName === '..') {
    return null;
  }
  const resolvedPath = path.resolve(baseDir, cleanName);
  if (!resolvedPath.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolvedPath;
}

const documentStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DOCUMENTS_DIR),
  filename: (_req, file, cb) => cb(null, makeSafeFilename(file.originalname, 'doc'))
});

const serviceImageStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, SERVICES_DIR),
  filename: (_req, file, cb) => cb(null, makeSafeFilename(file.originalname, 'srv'))
});

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AVATARS_DIR),
  filename: (_req, file, cb) => cb(null, makeSafeFilename(file.originalname, 'avatar'))
});

const rawProviderDocuments = multer({
  storage: documentStorage,
  limits: {
    fileSize: IS_SERVERLESS ? 1.5 * 1024 * 1024 : 5 * 1024 * 1024, // Vercel caps request bodies at 4.5 MB
    files: IS_SERVERLESS ? 3 : 5
  },
  fileFilter: (_req, file, cb) => {
    if (!DOCUMENT_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only PDF, JPG, PNG, or WebP verification files are allowed.');
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  }
});

const rawServiceImage = multer({
  storage: serviceImageStorage,
  limits: {
    fileSize: IS_SERVERLESS ? 1.5 * 1024 * 1024 : 3 * 1024 * 1024,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only JPG, PNG, or WebP images are allowed for services.');
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  }
});

const rawUserAvatar = multer({
  storage: avatarStorage,
  limits: {
    fileSize: IS_SERVERLESS ? 1 * 1024 * 1024 : 2 * 1024 * 1024,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only JPG, PNG, or WebP profile photos are allowed.');
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  }
});


/* ----------------------------------------------------------------------------
   Durable uploads on serverless.
   Files are written to disk (fine within one request) and, when MongoDB is the
   database, also stored as bytes in the `upload_blobs` collection. Any other
   instance can then restore a file it does not have on disk (see ensureUploadOnDisk).
---------------------------------------------------------------------------- */
const SUBDIR_FOR = { documents: 'documents', services: 'services', avatars: 'avatars' };

function blobsCollection() {
  return mongoose.connection.db.collection('upload_blobs');
}

async function persistFiles(files, subdir) {
  if (!isMongoConnected() || !files.length) return;
  const col = blobsCollection();
  for (const f of files) {
    const data = await fs.promises.readFile(f.path);
    await col.updateOne(
      { _id: `${subdir}/${f.filename}` },
      { $set: { subdir, filename: f.filename, mimeType: f.mimetype, size: data.length, data, createdAt: new Date() } },
      { upsert: true }
    );
  }
}

function withPersist(multerMiddleware, subdir) {
  return (req, res, next) => {
    multerMiddleware(req, res, async (err) => {
      if (err) return next(err);
      try {
        const files = req.files ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat()) : req.file ? [req.file] : [];
        await persistFiles(files, subdir);
        return next();
      } catch (persistErr) {
        console.error('Could not persist upload to MongoDB:', persistErr.message);
        const e = new Error('Could not store the uploaded file. Please try again.');
        e.statusCode = 503;
        e.expose = true;
        return next(e);
      }
    });
  };
}

// Same API as multer instances: .single(field) / .array(field, max)
const wrap = (raw, subdir) => ({
  single: (field) => withPersist(raw.single(field), subdir),
  array: (field, max) => withPersist(raw.array(field, max), subdir)
});
export const uploadProviderDocuments = wrap(rawProviderDocuments, 'documents');
export const uploadServiceImage = wrap(rawServiceImage, 'services');
export const uploadUserAvatar = wrap(rawUserAvatar, 'avatars');

/**
 * Returns an absolute path to the file, restoring it from MongoDB first when this instance
 * does not have it on disk. Returns null when the file does not exist anywhere.
 */
export async function ensureUploadOnDisk(subdir, filename) {
  const filePath = resolveSafeUploadPath(subdir, filename);
  if (!filePath) return null;
  if (fs.existsSync(filePath)) return filePath;
  if (!isMongoConnected()) return null;
  const key = `${SUBDIR_FOR[subdir] || 'documents'}/${path.basename(String(filename))}`;
  const doc = await blobsCollection().findOne({ _id: key });
  if (!doc?.data) return null;
  const buf = Buffer.isBuffer(doc.data) ? doc.data : Buffer.from(doc.data.buffer || doc.data);
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  await fs.promises.writeFile(filePath, buf);
  return filePath;
}
