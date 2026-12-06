// Sliding-window in-memory rate limiter for authentication endpoints

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxRequests = 15,
  keyPrefix = 'rl',
  message = 'Too many requests. Please wait a few minutes and try again.'
} = {}) {
  const store = new Map();

  // Periodically prune expired entries to prevent unbounded memory growth
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, timestamps] of store.entries()) {
      const valid = timestamps.filter((ts) => now - ts < windowMs);
      if (valid.length === 0) {
        store.delete(key);
      } else {
        store.set(key, valid);
      }
    }
  }, Math.min(windowMs, 5 * 60 * 1000));

  if (typeof cleanupInterval.unref === 'function') {
    cleanupInterval.unref();
  }

  return (req, res, next) => {
    const now = Date.now();
    const clientIp = getClientIp(req);
    const key = `${keyPrefix}:${clientIp}`;

    const timestamps = (store.get(key) || []).filter(
      (ts) => now - ts < windowMs
    );

    const remaining = Math.max(0, maxRequests - timestamps.length - 1);
    res.setHeader('RateLimit-Limit', String(maxRequests));
    res.setHeader('RateLimit-Remaining', String(remaining));

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0];
      const retryAfterSec = Math.max(
        1,
        Math.ceil((windowMs - (now - oldest)) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message
      });
    }

    timestamps.push(now);
    store.set(key, timestamps);
    return next();
  };
}

export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 20,
  keyPrefix: 'login',
  message: 'Too many login attempts. Please try again later.'
});

export const registerRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: Number(process.env.REGISTER_RATE_LIMIT_MAX) || 15,
  keyPrefix: 'register',
  message: 'Too many registration attempts from this network. Please try again later.'
});

export const verificationRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: Number(process.env.VERIFICATION_RATE_LIMIT_MAX) || 15,
  keyPrefix: 'verify',
  message: 'Too many verification attempts. Please wait a few minutes and try again.'
});

export const forgotPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: Number(process.env.PASSWORD_RESET_RATE_LIMIT_MAX) || 10,
  keyPrefix: 'pwdreset',
  message: 'Too many password reset requests. Please wait a few minutes before retrying.'
});

export const adminMutationRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: Number(process.env.ADMIN_RATE_LIMIT_MAX) || 120,
  keyPrefix: 'adminmut',
  message: 'Too many administrative actions in a short period. Please slow down.'
});
