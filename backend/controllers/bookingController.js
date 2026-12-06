import fs from 'node:fs';
import { bookingService } from '../services/bookingService.js';
import { NotificationModel } from '../models/Notification.js';
import { resolveSafeUploadPath } from '../middleware/upload.js';

export const bookingController = {
  async listServices(_req, res, next) {
    try {
      const { services, categories } = await bookingService.listCatalogServices();
      return res.status(200).json({
        success: true,
        services,
        categories
      });
    } catch (err) {
      return next(err);
    }
  },

  streamServiceImage(req, res, next) {
    try {
      const filePath = resolveSafeUploadPath('services', req.params.filename);
      if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).json({
          success: false,
          message: 'Service image not found.'
        });
      }
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(filePath);
    } catch (err) {
      return next(err);
    }
  },

  async listVerifiedProviders(req, res, next) {
    try {
      const providers = await bookingService.listVerifiedProviders({
        category: req.query?.category,
        city: req.query?.city
      });
      return res.status(200).json({
        success: true,
        providers
      });
    } catch (err) {
      return next(err);
    }
  },

  async createBooking(req, res, next) {
    try {
      const booking = await bookingService.createBooking({
        customer: req.user,
        payload: req.body
      });
      return res.status(201).json({
        success: true,
        message: `Booking ${booking.trackingId} created and sent to provider.`,
        booking
      });
    } catch (err) {
      return next(err);
    }
  },

  async listMyBookings(req, res, next) {
    try {
      const bookings = await bookingService.listMyBookings(req.user);
      return res.status(200).json({
        success: true,
        bookings
      });
    } catch (err) {
      return next(err);
    }
  },

  async getBookingById(req, res, next) {
    try {
      const booking = await bookingService.getBookingById({
        user: req.user,
        bookingId: req.params.id
      });
      return res.status(200).json({
        success: true,
        booking
      });
    } catch (err) {
      return next(err);
    }
  },

  async acceptBooking(req, res, next) {
    try {
      const booking = await bookingService.acceptBooking({
        provider: req.user,
        bookingId: req.params.id
      });
      return res.status(200).json({
        success: true,
        message: `Booking ${booking.trackingId} accepted.`,
        booking
      });
    } catch (err) {
      return next(err);
    }
  },

  async rejectBooking(req, res, next) {
    try {
      const booking = await bookingService.rejectBooking({
        provider: req.user,
        bookingId: req.params.id,
        reason: req.body?.reason
      });
      return res.status(200).json({
        success: true,
        message: `Booking ${booking.trackingId} declined.`,
        booking
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateBookingStatus(req, res, next) {
    try {
      const booking = await bookingService.updateBookingStatus({
        provider: req.user,
        bookingId: req.params.id,
        status: req.body?.status,
        note: req.body?.note
      });
      return res.status(200).json({
        success: true,
        message: `Booking ${booking.trackingId} marked as ${booking.status}.`,
        booking
      });
    } catch (err) {
      return next(err);
    }
  },

  async cancelBooking(req, res, next) {
    try {
      const booking = await bookingService.cancelBooking({
        user: req.user,
        bookingId: req.params.id,
        reason: req.body?.reason
      });
      return res.status(200).json({
        success: true,
        message: `Booking ${booking.trackingId} cancelled.`,
        booking
      });
    } catch (err) {
      return next(err);
    }
  },

  async listNotifications(req, res, next) {
    try {
      const notifications = await NotificationModel.findByUserId(req.user.id);
      return res.status(200).json({
        success: true,
        notifications
      });
    } catch (err) {
      return next(err);
    }
  },

  async markNotificationRead(req, res, next) {
    try {
      const updated = await NotificationModel.markAsRead(req.params.id, req.user.id);
      if (!updated) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found.'
        });
      }
      return res.status(200).json({
        success: true,
        notification: updated
      });
    } catch (err) {
      return next(err);
    }
  },

  async markAllNotificationsRead(req, res, next) {
    try {
      await NotificationModel.markAllAsRead(req.user.id);
      return res.status(200).json({
        success: true,
        message: 'All notifications marked as read.'
      });
    } catch (err) {
      return next(err);
    }
  },

  async getBookingReceipt(req, res, next) {
    try {
      const origin = req.headers.origin || `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.headers.host}`;
      const data = await bookingService.getBookingReceipt({
        user: req.user,
        bookingId: req.params.id,
        originHint: origin
      });
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async listMyReceipts(req, res, next) {
    try {
      const origin = req.headers.origin || `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.headers.host}`;
      const receipts = await bookingService.listMyReceipts({
        user: req.user,
        originHint: origin
      });
      return res.status(200).json({
        success: true,
        receipts
      });
    } catch (err) {
      return next(err);
    }
  },

  async downloadBookingReceipt(req, res, next) {
    try {
      const origin = req.headers.origin || `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.headers.host}`;
      const file = await bookingService.downloadBookingReceipt({
        user: req.user,
        bookingId: req.params.id,
        format: req.query?.format || 'svg',
        originHint: origin
      });
      res.setHeader('Content-Type', file.contentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${file.filename}"`
      );
      return res.status(200).send(file.content);
    } catch (err) {
      return next(err);
    }
  },

  async getPublicTracking(req, res, next) {
    try {
      const tracking = await bookingService.getPublicTrackingByToken(req.params.token);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        success: true,
        tracking
      });
    } catch (err) {
      return next(err);
    }
  },

  async getMyWallet(req, res, next) {
    try {
      const data = await bookingService.getMyWallet({
        user: req.user,
        search: req.query?.search,
        status: req.query?.status,
        page: req.query?.page,
        limit: req.query?.limit
      });
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async topUpWallet(req, res, next) {
    try {
      const data = await bookingService.topUpCustomerWallet({
        user: req.user,
        amount: req.body?.amount
      });
      return res.status(200).json({
        success: true,
        message: `Added PKR ${Number(req.body?.amount || 0).toLocaleString()} to your Sahulat wallet.`,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  }
};
