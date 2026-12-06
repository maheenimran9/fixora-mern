import { useEffect, useState } from 'react';
import { getSocket } from '../socket/socketClient';
import { useAuth } from './useAuth';

export function useSocket({
  onBookingCreated,
  onBookingUpdated,
  onNotificationNew,
  onAdminProviderApplied,
  onAdminBookingCreated,
  onAdminBookingUpdated,
  onAdminTransactionCreated,
  onAdminCatalogUpdated
} = {}) {
  const { isAuthenticated } = useAuth();
  const [rooms, setRooms] = useState([]);

  useEffect(() => {
    if (!isAuthenticated) {
      setRooms([]);
      return;
    }

    const socket = getSocket();
    if (!socket) return;

    const handleSessionConnected = (payload) => {
      if (Array.isArray(payload?.rooms)) {
        setRooms(payload.rooms);
      }
    };

    socket.on('session:connected', handleSessionConnected);
    if (onBookingCreated) socket.on('booking:created', onBookingCreated);
    if (onBookingUpdated) socket.on('booking:updated', onBookingUpdated);
    if (onNotificationNew) socket.on('notification:new', onNotificationNew);
    if (onAdminProviderApplied) socket.on('admin:provider-applied', onAdminProviderApplied);
    if (onAdminBookingCreated) socket.on('admin:booking-created', onAdminBookingCreated);
    if (onAdminBookingUpdated) socket.on('admin:booking-updated', onAdminBookingUpdated);
    if (onAdminTransactionCreated) socket.on('admin:transaction-created', onAdminTransactionCreated);
    if (onAdminCatalogUpdated) socket.on('admin:catalog-updated', onAdminCatalogUpdated);

    return () => {
      socket.off('session:connected', handleSessionConnected);
      if (onBookingCreated) socket.off('booking:created', onBookingCreated);
      if (onBookingUpdated) socket.off('booking:updated', onBookingUpdated);
      if (onNotificationNew) socket.off('notification:new', onNotificationNew);
      if (onAdminProviderApplied) socket.off('admin:provider-applied', onAdminProviderApplied);
      if (onAdminBookingCreated) socket.off('admin:booking-created', onAdminBookingCreated);
      if (onAdminBookingUpdated) socket.off('admin:booking-updated', onAdminBookingUpdated);
      if (onAdminTransactionCreated) socket.off('admin:transaction-created', onAdminTransactionCreated);
      if (onAdminCatalogUpdated) socket.off('admin:catalog-updated', onAdminCatalogUpdated);
    };
  }, [
    isAuthenticated,
    onBookingCreated,
    onBookingUpdated,
    onNotificationNew,
    onAdminProviderApplied,
    onAdminBookingCreated,
    onAdminBookingUpdated,
    onAdminTransactionCreated,
    onAdminCatalogUpdated
  ]);

  return {
    socket: getSocket(),
    rooms
  };
}
