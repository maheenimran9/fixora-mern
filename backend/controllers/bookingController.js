import fs from 'node:fs';
import { bookingService } from '../services/bookingService.js';
import { NotificationModel } from '../models/Notification.js';
import { ensureUploadOnDisk } from '../middleware/upload.js';

function getRequestOrigin(req) {
  return (
    req.headers.origin ||
    `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.headers.host}`
  );
}

function extractIdempotencyKey(req) {
  return String(
    req.headers['idempotency-key'] ||
      req.body?.idempotencyKey ||
      ''
  ).trim();
}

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

  async streamServiceImage(req, res, next) {
    try {
      const filePath = await ensureUploadOnDisk('services', req.params.filename);
      if (!filePath) {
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

  async getPublicProviderProfile(req, res, next) {
    try {
      const provider = await bookingService.getPublicProviderProfile(req.params.id);
      return res.status(200).json({
        success: true,
        provider
      });
    } catch (err) {
      return next(err);
    }
  },

  async createBooking(req, res, next) {
    try {
      const result = await bookingService.createBooking({
        customer: req.user,
        payload: req.body,
        idempotencyKey: extractIdempotencyKey(req)
      });
      return res.status(result.idempotentReplay ? 200 : 201).json({
        success: true,
        idempotentReplay: Boolean(result.idempotentReplay),
        message: result.idempotentReplay
          ? `Booking ${result.booking.trackingId} was already submitted (duplicate prevented).`
          : result.booking.paymentStatus === 'Paid'
            ? `Booking ${result.booking.trackingId} created and paid via Sahulat Wallet.`
            : `Booking ${result.booking.trackingId} created and sent to provider.`,
        booking: result.booking,
        transaction: result.transaction,
        walletBalance: result.walletBalance
      });
    } catch (err) {
      return next(err);
    }
  },

  async payBooking(req, res, next) {
    try {
      const result = await bookingService.payBookingWithWallet({
        customer: req.user,
        bookingId: req.params.id,
        idempotencyKey: extractIdempotencyKey(req)
      });
      return res.status(200).json({
        success: true,
        idempotentReplay: Boolean(result.idempotentReplay),
        alreadyPaid: Boolean(result.alreadyPaid),
        message: result.idempotentReplay
          ? `Payment for ${result.booking.trackingId} was already confirmed (${result.transaction?.transactionId}). No duplicate deduction occurred.`
          : `Rs. ${Number(result.transaction?.amount || 0).toLocaleString()} paid from your Sahulat Wallet. Remaining balance: Rs. ${Number(result.walletBalance || 0).toLocaleString()}.`,
        booking: result.booking,
        transaction: result.transaction,
        walletBalance: result.walletBalance
      });
    } catch (err) {
      return next(err);
    }
  },

  async payWalletBooking(req, res, next) {
    try {
      const bookingId = req.body?.bookingId;
      if (!bookingId) {
        return res.status(400).json({
          success: false,
          message: 'bookingId is required to process a wallet payment.'
        });
      }
      const result = await bookingService.payBookingWithWallet({
        customer: req.user,
        bookingId,
        idempotencyKey: extractIdempotencyKey(req)
      });
      return res.status(200).json({
        success: true,
        idempotentReplay: Boolean(result.idempotentReplay),
        alreadyPaid: Boolean(result.alreadyPaid),
        message: result.idempotentReplay
          ? `Payment for ${result.booking.trackingId} was already confirmed (${result.transaction?.transactionId}). No duplicate deduction occurred.`
          : `Rs. ${Number(result.transaction?.amount || 0).toLocaleString()} paid from your Sahulat Wallet. Remaining balance: Rs. ${Number(result.walletBalance || 0).toLocaleString()}.`,
        booking: result.booking,
        transaction: result.transaction,
        walletBalance: result.walletBalance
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
        message:
          booking.paymentStatus === 'Refunded'
            ? `Booking ${booking.trackingId} cancelled and refunded to your Sahulat Wallet.`
            : `Booking ${booking.trackingId} cancelled.`,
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
      const data = await bookingService.getBookingReceipt({
        user: req.user,
        bookingId: req.params.id,
        originHint: getRequestOrigin(req)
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
      const receipts = await bookingService.listMyReceipts({
        user: req.user,
        originHint: getRequestOrigin(req)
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
      const file = await bookingService.downloadBookingReceipt({
        user: req.user,
        bookingId: req.params.id,
        format: req.query?.format || 'svg',
        originHint: getRequestOrigin(req)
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
        type: req.query?.type,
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
        amount: req.body?.amount,
        idempotencyKey: extractIdempotencyKey(req)
      });
      return res.status(200).json({
        success: true,
        message: data.idempotentReplay
          ? `Wallet top-up already applied (${data.transaction?.transactionId}).`
          : `Added Rs. ${Number(data.transaction?.amount || 0).toLocaleString()} to your Sahulat Wallet.`,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async getProviderSlots(req, res, next) {
    try {
      const data = await bookingService.getProviderSlots({
        providerId: req.params.id,
        date: req.query?.date || ''
      });
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateProviderAvailability(req, res, next) {
    try {
      const user = await bookingService.updateProviderAvailability({
        provider: req.user,
        payload: req.body
      });
      return res.status(200).json({
        success: true,
        message: 'Availability schedule updated.',
        user
      });
    } catch (err) {
      return next(err);
    }
  },

  async createReview(req, res, next) {
    try {
      const data = await bookingService.createReview({
        customer: req.user,
        bookingId: req.params.bookingId,
        rating: req.body?.rating,
        comment: req.body?.comment
      });
      return res.status(201).json({
        success: true,
        message: 'Thank you! Your review has been published.',
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async listMyReviews(req, res, next) {
    try {
      const reviews = await bookingService.listMyReviews(req.user);
      return res.status(200).json({
        success: true,
        reviews
      });
    } catch (err) {
      return next(err);
    }
  },

  async listProviderReviews(req, res, next) {
    try {
      const data = await bookingService.listProviderReviews(req.params.providerId);
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  }
};
