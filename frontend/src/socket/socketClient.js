import { io } from 'socket.io-client';
import { getAccessToken } from '../services/authService';

let socketInstance = null;

function resolveSocketUrl() {
  const configured = (import.meta.env.VITE_SOCKET_URL || '').trim();
  if (configured) return configured;
  if (typeof window !== 'undefined') return window.location.origin;
  return undefined;
}

export function connectSocket({
  onSessionConnected,
  onSessionRevoked,
  onProviderStatusUpdated
} = {}) {
  const token = getAccessToken();
  if (!token) return null;

  if (socketInstance) {
    socketInstance.auth = { token };
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  const socketUrl = resolveSocketUrl();
  socketInstance = io(socketUrl, {
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5
  });

  if (onSessionConnected) {
    socketInstance.on('session:connected', onSessionConnected);
  }
  if (onSessionRevoked) {
    socketInstance.on('session:revoked', onSessionRevoked);
  }
  if (onProviderStatusUpdated) {
    socketInstance.on('provider:status-updated', onProviderStatusUpdated);
  }

  return socketInstance;
}

export function getSocket() {
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
}
