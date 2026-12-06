import { Server } from 'socket.io';
import { verifyAccessToken } from '../utils/generateToken.js';
import { UserModel, sanitizeUser } from '../models/User.js';

import { BookingReceiptModel } from '../models/BookingReceipt.js';

let ioInstance = null;

export function initSocketServer(httpServer, { corsOrigin } = {}) {
  ioInstance = new Server(httpServer, {
    cors: corsOrigin
      ? {
          origin: corsOrigin,
          credentials: true
        }
      : undefined
  });

  // Authenticate every private portal Socket.IO connection using JWT access token
  ioInstance.use(async (socket, next) => {
    try {
      const handshakeToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!handshakeToken) {
        return next(new Error('Authentication token required for real-time connection.'));
      }

      let decoded;
      try {
        decoded = verifyAccessToken(handshakeToken);
      } catch {
        return next(new Error('Invalid or expired authentication token.'));
      }

      const user = await UserModel.findById(decoded.sub);
      if (!user || user.isActive === false) {
        return next(new Error('Account is unavailable or deactivated.'));
      }

      socket.user = sanitizeUser(user);
      return next();
    } catch (err) {
      return next(err);
    }
  });

  ioInstance.on('connection', (socket) => {
    const user = socket.user;
    const userRoom = `user:${user.id}`;
    const roleRoom = `role:${user.role}`;

    socket.join(userRoom);
    socket.join(roleRoom);

    socket.emit('session:connected', {
      userId: user.id,
      role: user.role,
      rooms: [userRoom, roleRoom],
      connectedAt: new Date().toISOString()
    });

    socket.on('presence:ping', (callback) => {
      const ackPayload = {
        ok: true,
        userId: user.id,
        role: user.role,
        serverTime: new Date().toISOString()
      };
      if (typeof callback === 'function') {
        callback(ackPayload);
      } else {
        socket.emit('presence:pong', ackPayload);
      }
    });
  });

  // Isolated read-only namespace for public QR booking tracking pages
  const publicTrackNamespace = ioInstance.of('/public-track');
  publicTrackNamespace.on('connection', (socket) => {
    socket.on('track:subscribe', async (rawPayload, callback) => {
      try {
        const extracted =
          typeof rawPayload === 'object' && rawPayload !== null
            ? rawPayload.token
            : rawPayload;
        const cleanToken = String(extracted || '').trim();
        if (!/^[A-Za-z0-9_-]{16,128}$/.test(cleanToken)) {
          if (typeof callback === 'function') callback({ ok: false, error: 'Invalid token' });
          return;
        }
        const receipt = await BookingReceiptModel.findByPublicToken(cleanToken);
        if (!receipt || receipt.status !== 'Active') {
          if (typeof callback === 'function') callback({ ok: false, error: 'Not active' });
          return;
        }
        for (const room of socket.rooms) {
          if (room !== socket.id) socket.leave(room);
        }
        socket.join(`track:${cleanToken}`);
        if (typeof callback === 'function') callback({ ok: true });
      } catch {
        if (typeof callback === 'function') callback({ ok: false });
      }
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}

export function emitToRole(role, event, payload) {
  if (!ioInstance || !role) return;
  ioInstance.to(`role:${role}`).emit(event, payload);
}

export function emitPublicTrackingUpdate(publicToken, safeTrackingPayload) {
  if (!ioInstance || !publicToken || !safeTrackingPayload) return;
  ioInstance.of('/public-track').to(`track:${publicToken}`).emit('track:updated', safeTrackingPayload);
}
