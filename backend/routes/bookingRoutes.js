import { Router } from 'express';
import { bookingController } from '../controllers/bookingController.js';
import { protect } from '../middleware/protect.js';
import { authorize, requireApprovedProvider } from '../middleware/authorize.js';

const router = Router();

// Public catalog, verified provider discovery & public QR tracking (read-only, privacy-safe)
router.get('/services', bookingController.listServices);
router.get('/services/images/:filename', bookingController.streamServiceImage);
router.get('/providers/verified', bookingController.listVerifiedProviders);
router.get('/public/track/:token', bookingController.getPublicTracking);

// Booking management & QR receipt routes
router.post('/bookings', protect, authorize('Customer'), bookingController.createBooking);
router.get('/bookings/my', protect, bookingController.listMyBookings);
router.get('/bookings/my-receipts', protect, bookingController.listMyReceipts);
router.get('/bookings/:id/receipt/download', protect, bookingController.downloadBookingReceipt);
router.get('/bookings/:id/receipt', protect, bookingController.getBookingReceipt);
router.get('/bookings/:id', protect, bookingController.getBookingById);

router.patch(
  '/bookings/:id/accept',
  protect,
  authorize('Provider'),
  requireApprovedProvider,
  bookingController.acceptBooking
);

router.patch(
  '/bookings/:id/reject',
  protect,
  authorize('Provider'),
  requireApprovedProvider,
  bookingController.rejectBooking
);

router.patch(
  '/bookings/:id/status',
  protect,
  authorize('Provider'),
  requireApprovedProvider,
  bookingController.updateBookingStatus
);

router.patch('/bookings/:id/cancel', protect, bookingController.cancelBooking);

// Customer & Provider simulated wallet + transactions
router.get('/wallet/my', protect, bookingController.getMyWallet);
router.post('/wallet/topup', protect, authorize('Customer'), bookingController.topUpWallet);

// Persistent notifications routes
router.get('/notifications', protect, bookingController.listNotifications);
router.patch('/notifications/read-all', protect, bookingController.markAllNotificationsRead);
router.patch('/notifications/:id/read', protect, bookingController.markNotificationRead);

export default router;
