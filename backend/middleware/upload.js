import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_ROOT = path.resolve(__dirname, '../uploads');
const DOCUMENTS_DIR = path.resolve(UPLOADS_ROOT, 'documents');
const SERVICES_DIR = path.resolve(UPLOADS_ROOT, 'services');

fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });
fs.mkdirSync(SERVICES_DIR, { recursive: true });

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
  const baseDir = subdir === 'services' ? SERVICES_DIR : DOCUMENTS_DIR;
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

export const uploadProviderDocuments = multer({
  storage: documentStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max per document
    files: 3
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

export const uploadServiceImage = multer({
  storage: serviceImageStorage,
  limits: {
    fileSize: 3 * 1024 * 1024, // 3 MB max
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
