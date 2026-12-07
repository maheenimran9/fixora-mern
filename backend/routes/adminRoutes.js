import express from 'express';
import { adminController } from '../controllers/adminController.js';
import { protect } from '../middleware/protect.js';
import { authorize } from '../middleware/authorize.js';
import { adminMutationRateLimiter } from '../middleware/rateLimiter.js';
import { uploadServiceImage } from '../middleware/upload.js';

const router = express.Router();

function optionalServiceImageUpload(req, res, next) {
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('multipart/form-data')) {
    return uploadServiceImage.single('image')(req, res, next);
  }
  return next();
}

// Enforce Admin JWT + Role authorization for every route in this router
router.use('/admin', protect, authorize('Admin'));

// Overview & real-time aggregated analytics
router.get('/admin/overview', adminController.overview);
router.get('/admin/analytics/overview', adminController.overview);

// Provider applications, verification documents & directory management
router.get('/admin/providers', adminController.listProviders);
router.get('/admin/providers/:id', adminController.getProviderDetail);
router.get('/admin/providers/:id/documents/:filename', adminController.viewProviderDocument);
router.post('/admin/providers/:id/approve', adminMutationRateLimiter, adminController.approveProvider);
router.post('/admin/providers/:id/reject', adminMutationRateLimiter, adminController.rejectProvider);
router.patch('/admin/providers/:id/status', adminMutationRateLimiter, adminController.toggleProviderStatus);

// Customer management
router.get('/admin/customers', adminController.listCustomers);
router.get('/admin/customers/:id', adminController.getCustomerDetail);
router.patch('/admin/customers/:id/status', adminMutationRateLimiter, adminController.toggleCustomerStatus);

// Booking management & valid lifecycle transitions
router.get('/admin/bookings', adminController.listBookings);
router.get('/admin/bookings/:id', adminController.getBookingDetail);
router.patch('/admin/bookings/:id/status', adminMutationRateLimiter, adminController.updateBookingStatus);
router.patch('/admin/bookings/:id/cancel', adminMutationRateLimiter, adminController.cancelBooking);

// Service categories CRUD
router.get('/admin/categories', adminController.listCategories);
router.post('/admin/categories', adminMutationRateLimiter, adminController.createCategory);
router.patch('/admin/categories/:id', adminMutationRateLimiter, adminController.updateCategory);
router.delete('/admin/categories/:id', adminMutationRateLimiter, adminController.deleteCategory);

// Services CRUD + image upload
router.get('/admin/services', adminController.listServices);
router.post(
  '/admin/services',
  adminMutationRateLimiter,
  optionalServiceImageUpload,
  adminController.createService
);
router.patch(
  '/admin/services/:id',
  adminMutationRateLimiter,
  optionalServiceImageUpload,
  adminController.updateService
);
router.delete('/admin/services/:id', adminMutationRateLimiter, adminController.deleteService);

// Simulated wallet transactions & QR booking receipts
router.get('/admin/transactions', adminController.listTransactions);
router.get('/admin/receipts', adminController.listReceipts);
router.post('/admin/receipts/:bookingId/regenerate', adminMutationRateLimiter, adminController.regenerateReceipt);
router.post('/admin/receipts/:bookingId/revoke', adminMutationRateLimiter, adminController.revokeReceipt);

// Reports & CSV exports
router.get('/admin/reports', adminController.getReports);
router.get('/admin/reports/export', adminMutationRateLimiter, adminController.exportReportCsv);

// Notifications & activity audit logs
router.get('/admin/notifications', adminController.listNotifications);
router.patch('/admin/notifications/read-all', adminController.markAllNotificationsRead);
router.patch('/admin/notifications/:id/read', adminController.markNotificationRead);
router.get('/admin/activities', adminController.listActivities);

export default router;
