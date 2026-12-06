import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_EXPIRES_DAYS_DEFAULT = 7;
const REFRESH_EXPIRES_DAYS_REMEMBER = 30;

const runtimeAccessSecret = crypto.randomBytes(32).toString('hex');
const runtimeRefreshSecret = crypto.randomBytes(32).toString('hex');

function getAccessSecret() {
  return process.env.JWT_ACCESS_SECRET?.trim() || runtimeAccessSecret;
}

function getRefreshSecret() {
  return process.env.JWT_REFRESH_SECRET?.trim() || runtimeRefreshSecret;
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
