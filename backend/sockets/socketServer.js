import { verifyAccessToken } from '../utils/generateToken.js';
import { UserModel, sanitizeUser } from '../models/User.js';
import { BookingModel } from '../models/Booking.js';

let ioInstance = null;

function extractHandshakeToken(socket) {
  const authToken = socket.handshake?.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const headerAuth = socket.handshake?.headers?.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }
  return '';
}

function matchesOrigin(origin, patterns) {
  if (!origin) return true;
  if (!patterns || patterns.length === 0 || patterns.includes('*')) return true;
  const clean = String(origin).trim().replace(/\/+$/, '');
  return patterns.some((pattern) => {
    if (pattern === '*' || pattern === clean) return true;
    if (pattern.includes('*')) {
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      return new RegExp(`^${escaped}$`, 'i').test(clean);
    }
    return false;
  });
}

/**
 * Attach JWT-authenticated Socket.IO server to an existing Node HTTP server.
 * Dynamically imports `socket.io` so serverless runtimes (e.g. Vercel) never pay cold-start overhead.
 */
export async function initSocketServer(httpServer, { allowedOrigins = [] } = {}) {
  if (!httpServer) return null;

  const { Server } = await import('socket.io');
  const allowPatterns =
    allowedOrigins.length > 0
      ? [...new Set([...allowedOrigins, 'http://localhost:5173', 'http://localhost:3000'])]
      : ['*'];

  const io = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (matchesOrigin(origin, allowPatterns)) {
          return callback(null, true);
        }
        return callback(new Error('Socket origin not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST']
    },
    transports: ['websocket', 'polling']
  });

  // Authenticate every WebSocket handshake with a valid JWT access token
  io.use(async (socket, next) => {
    try {
      const token = extractHandshakeToken(socket);
      if (!token) {
        return next(new Error('Authentication required: missing JWT token.'));
      }

      const decoded = verifyAccessToken(token);
      const user = await UserModel.findById(decoded.sub);
      if (!user || user.isActive === false) {
        return next(new Error('Authentication failed: account unavailable.'));
      }

      socket.user = sanitizeUser(user);
      return next();
    } catch {
      return next(new Error('Authentication failed: invalid or expired token.'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    if (!user?.id) {
      socket.disconnect(true);
      return;
    }

    // Room-based isolation per authenticated identity & server-verified role
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    if (user.role === 'Admin') {
      socket.join('admins');
    } else if (user.role === 'Provider' && user.approvalStatus === 'Approved' && user.isVerified) {
      socket.join('providers:verified');
    }

    socket.emit('socket:authenticated', {
      userId: user.id,
      role: user.role,
      connectedAt: new Date().toISOString()
    });

    // Server-authorized per-booking subscription (enforces ownership / Admin role)
    socket.on('booking:join', async (bookingId, ack) => {
      try {
        const cleanId = String(bookingId || '').trim();
        if (!cleanId) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Invalid booking ID.' });
          return;
        }
        const booking = await BookingModel.findById(cleanId);
        if (!booking) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Booking not found.' });
          return;
        }
        const isOwner =
          user.role === 'Admin' ||
          booking.customerId === user.id ||
          booking.providerId === user.id;
        if (!isOwner) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Access denied.' });
          return;
        }
        socket.join(`booking:${booking.id}`);
        if (typeof ack === 'function') ack({ ok: true, room: `booking:${booking.id}` });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, message: 'Unable to join booking room.' });
      }
    });

    socket.on('booking:leave', (bookingId) => {
      const cleanId = String(bookingId || '').trim();
      if (cleanId) {
        socket.leave(`booking:${cleanId}`);
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getSocketServer() {
  return ioInstance;
}

export function isSocketServerActive() {
  return Boolean(ioInstance);
}

export function emitNotification(userId, notification) {
  if (!ioInstance || !userId || !notification) return;
  ioInstance.to(`user:${userId}`).emit('notification:new', {
    notification
  });
}

export function emitBookingCreated(booking) {
  if (!ioInstance || !booking?.id) return;
  const payload = {
    bookingId: booking.id,
    trackingId: booking.trackingId,
    serviceTitle: booking.serviceTitle,
    serviceCategory: booking.serviceCategory,
    city: booking.city,
    area: booking.area,
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    estimatedPrice: booking.estimatedPrice,
    customerId: booking.customerId,
    customerName: booking.customerName,
    providerId: booking.providerId,
    providerBusinessName: booking.providerBusinessName || booking.providerName,
    scheduledDate: booking.scheduledDate,
    scheduledTime: booking.scheduledTime,
    createdAt: booking.createdAt || new Date().toISOString()
  };

  if (booking.providerId) {
    ioInstance.to(`user:${booking.providerId}`).emit('booking:created', payload);
  }
  if (booking.customerId) {
    ioInstance.to(`user:${booking.customerId}`).emit('booking:created', payload);
  }
  ioInstance.to('admins').emit('booking:created', payload);
}

export function emitBookingStatusUpdated(booking, meta = {}) {
  if (!ioInstance || !booking?.id) return;
  const payload = {
    bookingId: booking.id,
    trackingId: booking.trackingId,
    serviceTitle: booking.serviceTitle,
    previousStatus: meta.previousStatus || null,
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    changedByRole: meta.changedByRole || null,
    note: meta.note || '',
    updatedAt: new Date().toISOString()
  };

  if (booking.customerId) {
    ioInstance.to(`user:${booking.customerId}`).emit('booking:status_updated', payload);
  }
  if (booking.providerId) {
    ioInstance.to(`user:${booking.providerId}`).emit('booking:status_updated', payload);
  }
  ioInstance.to(`booking:${booking.id}`).emit('booking:status_updated', payload);
  ioInstance.to('admins').emit('booking:status_updated', payload);
}

export function emitProviderVerificationUpdated(provider) {
  if (!ioInstance || !provider?.id) return;
  const payload = {
    providerId: provider.id,
    businessName: provider.businessName || provider.name,
    approvalStatus: provider.approvalStatus,
    verificationStatus: provider.verificationStatus,
    isVerified: Boolean(provider.isVerified),
    updatedAt: new Date().toISOString()
  };
  ioInstance.to(`user:${provider.id}`).emit('provider:verification_updated', payload);
  ioInstance.to('admins').emit('provider:verification_updated', payload);
}
