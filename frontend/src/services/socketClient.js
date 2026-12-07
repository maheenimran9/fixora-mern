import { io } from 'socket.io-client';
import { API_BASE, getAccessToken } from './api';

let socketInstance = null;
let currentToken = null;

function resolveSocketUrl() {
  if (API_BASE) return API_BASE;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

function isServerlessSocketDisabled(url) {
  if (import.meta.env.VITE_DISABLE_SOCKET === 'true') {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.hostname.endsWith('.vercel.app');
  } catch {
    return String(url || '').includes('.vercel.app');
  }
}

export function connectRealtimeSocket() {
  const token = getAccessToken();
  if (!token) {
    disconnectRealtimeSocket();
    return null;
  }

  const url = resolveSocketUrl();
  if (!url || isServerlessSocketDisabled(url)) {
    disconnectRealtimeSocket();
    return null;
  }

  if (socketInstance && currentToken === token) {
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  currentToken = token;
  socketInstance = io(url, {
    path: '/socket.io',
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 4,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 6000,
    timeout: 8000
  });

  // Gracefully stop retrying if running against a serverless backend without WebSocket support
  socketInstance.on('connect_error', () => {
    // Silent fallback to standard REST API refetches
  });

  return socketInstance;
}

export function disconnectRealtimeSocket() {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
  currentToken = null;
}

export function subscribeRealtimeEvents({
  onNotification,
  onBookingCreated,
  onBookingStatusUpdated,
  onProviderVerificationUpdated,
  onReconnect
} = {}) {
  const socket = connectRealtimeSocket();
  if (!socket) {
    return () => {};
  }

  const handleNotification = (payload) => {
    if (payload?.notification && typeof onNotification === 'function') {
      onNotification(payload.notification);
    }
  };
  const handleBookingCreated = (payload) => {
    if (typeof onBookingCreated === 'function') {
      onBookingCreated(payload);
    }
  };
  const handleBookingStatusUpdated = (payload) => {
    if (typeof onBookingStatusUpdated === 'function') {
      onBookingStatusUpdated(payload);
    }
  };
  const handleProviderVerification = (payload) => {
    if (typeof onProviderVerificationUpdated === 'function') {
      onProviderVerificationUpdated(payload);
    }
  };
  const handleReconnect = () => {
    if (typeof onReconnect === 'function') {
      onReconnect();
    }
  };

  socket.on('notification:new', handleNotification);
  socket.on('booking:created', handleBookingCreated);
  socket.on('booking:status_updated', handleBookingStatusUpdated);
  socket.on('provider:verification_updated', handleProviderVerification);
  socket.io.on('reconnect', handleReconnect);

  return () => {
    socket.off('notification:new', handleNotification);
    socket.off('booking:created', handleBookingCreated);
    socket.off('booking:status_updated', handleBookingStatusUpdated);
    socket.off('provider:verification_updated', handleProviderVerification);
    socket.io.off('reconnect', handleReconnect);
  };
}
