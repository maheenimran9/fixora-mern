import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const IS_SERVERLESS_RUNTIME = Boolean(process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME);
// Frontend and backend are on different *.vercel.app hosts, so browsers may drop the refresh
// cookie. A longer access token keeps demo sessions alive there; override with JWT_ACCESS_EXPIRES_IN.
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || (IS_SERVERLESS_RUNTIME ? '12h' : '15m');
const REFRESH_EXPIRES_DAYS_DEFAULT = 7;
const REFRESH_EXPIRES_DAYS_REMEMBER = 30;

let warnedMissingAccessSecret = false;
let warnedMissingRefreshSecret = false;

function deriveStableFallbackSecret(purpose) {
  const seed =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.MONGODB_URI ||
    process.cwd();
  return crypto
    .createHash('sha256')
    .update(`sahulat:${purpose}:${seed}`)
    .digest('hex');
}

function getAccessSecret() {
  const configured =
    process.env.JWT_ACCESS_SECRET?.trim() || process.env.JWT_SECRET?.trim();
  if (configured) return configured;

  if (!warnedMissingAccessSecret) {
    warnedMissingAccessSecret = true;
    console.warn(
      'Warning: JWT_SECRET / JWT_ACCESS_SECRET is not set. Using deterministic fallback secret; set strong secrets in production.'
    );
  }
  return deriveStableFallbackSecret('access');
}

function getRefreshSecret() {
  const configured =
    process.env.JWT_REFRESH_SECRET?.trim() || process.env.JWT_SECRET?.trim();
  if (configured) return configured;

  if (!warnedMissingRefreshSecret) {
    warnedMissingRefreshSecret = true;
    console.warn(
      'Warning: JWT_REFRESH_SECRET / JWT_SECRET is not set. Using deterministic fallback secret; set strong secrets in production.'
    );
  }
  return deriveStableFallbackSecret('refresh');
}

export function generateAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      type: 'access'
    },
    getAccessSecret(),
    { expiresIn: ACCESS_EXPIRES_IN }
  );
}

export function generateRefreshToken(user, rememberMe = false) {
  const days = rememberMe
    ? REFRESH_EXPIRES_DAYS_REMEMBER
    : REFRESH_EXPIRES_DAYS_DEFAULT;
  const maxAgeMs = days * 24 * 60 * 60 * 1000;
  const jti = crypto.randomUUID();

  const token = jwt.sign(
    {
      sub: user.id,
      role: user.role,
      jti,
      rememberMe: Boolean(rememberMe),
      type: 'refresh'
    },
    getRefreshSecret(),
    { expiresIn: `${days}d` }
  );

  return {
    token,
    jti,
    maxAgeMs,
    expiresAt: Date.now() + maxAgeMs
  };
}

export function verifyAccessToken(token) {
  const decoded = jwt.verify(token, getAccessSecret());
  if (!decoded || typeof decoded !== 'object' || decoded.type !== 'access') {
    throw new Error('Invalid access token type');
  }
  return decoded;
}

export function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, getRefreshSecret());
  if (!decoded || typeof decoded !== 'object' || decoded.type !== 'refresh') {
    throw new Error('Invalid refresh token type');
  }
  return decoded;
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}
