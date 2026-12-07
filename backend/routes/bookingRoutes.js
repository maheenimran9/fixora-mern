import express from 'express';
import { bookingController } from '../controllers/bookingController.js';
import { protect } from '../middleware/protect.js';
import { authorize, requireApprovedProvider } from '../middleware/authorize.js';

const router = express.Router();

// Public catalog, verified provider discovery & public QR tracking (read-only, privacy-safe)
router.get('/services', bookingController.listServices);
router.get('/services/images/:filename', bookingController.streamServiceImage);
router.get('/providers/verified', bookingController.listVerifiedProviders);
router.get('/providers/:id/public', bookingController.getPublicProviderProfile);
router.get('/providers/:id/slots', bookingController.getProviderSlots);
router.patch(
  '/providers/availability',
  protect,
  authorize('Provider'),
  bookingController.updateProviderAvailability
);
router.get('/public/track/:token', bookingController.getPublicTracking);

// Booking management & QR receipt routes
router.post('/bookings', protect, authorize('Customer'), bookingController.createBooking);
router.get('/bookings/my', protect, bookingController.listMyBookings);
router.get('/bookings/my-receipts', protect, bookingController.listMyReceipts);
router.post('/bookings/:id/pay', protect, authorize('Customer'), bookingController.payBooking);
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

// Customer & Provider simulated wallet + idempotent payment endpoints
router.get('/wallet/my', protect, bookingController.getMyWallet);
router.post('/wallet/pay', protect, authorize('Customer'), bookingController.payWalletBooking);
router.post('/wallet/topup', protect, authorize('Customer'), bookingController.topUpWallet);

// Reviews & live ratings
router.get('/reviews/my', protect, authorize('Customer'), bookingController.listMyReviews);
router.get('/reviews/provider/:providerId', bookingController.listProviderReviews);
router.post('/reviews/:bookingId', protect, authorize('Customer'), bookingController.createReview);

// Persistent notifications routes (stored in DB, fetched via REST API)
router.get('/notifications', protect, bookingController.listNotifications);
router.patch('/notifications/read-all', protect, bookingController.markAllNotificationsRead);
router.patch('/notifications/:id/read', protect, bookingController.markNotificationRead);

export default router;
