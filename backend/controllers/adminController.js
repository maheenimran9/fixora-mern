import { adminService } from '../services/adminService.js';
import { authService } from '../services/authService.js';
import { bookingService } from '../services/bookingService.js';
import { NotificationModel } from '../models/Notification.js';
import { emitToUser } from '../sockets/socketHandler.js';

function extractRequestOrigin(req) {
  const origin = req.headers.origin;
  if (origin) return origin;
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return host ? `${proto}://${host}` : undefined;
}

export const adminController = {
  async overview(req, res, next) {
    try {
      const data = await adminService.getAnalyticsOverview();
      return res.status(200).json({
        success: true,
        role: req.user.role,
        message: 'Admin portal access granted.',
        user: req.user,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async listProviders(req, res, next) {
    try {
      const data = await adminService.listProviders({
        search: req.query?.search,
        status: req.query?.status,
        category: req.query?.category,
        accountStatus: req.query?.accountStatus,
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

  async getProviderDetail(req, res, next) {
    try {
      const data = await adminService.getProviderDetail(req.params.id);
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async viewProviderDocument(req, res, next) {
    try {
      const { filePath, docMeta } = await adminService.getProviderDocumentFile({
        providerId: req.params.id,
        filename: req.params.filename
      });
      if (docMeta.mimeType) {
        res.setHeader('Content-Type', docMeta.mimeType);
      }
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(docMeta.originalName || docMeta.filename)}"`
      );
      return res.sendFile(filePath);
    } catch (err) {
      return next(err);
    }
  },

  async approveProvider(req, res, next) {
    try {
      const updated = await authService.adminReviewProvider({
        adminId: req.user.id,
        adminName: req.user.name,
        providerId: req.params.id,
        decision: 'Approved',
        originHint: extractRequestOrigin(req)
      });
      emitToUser(updated.id, 'provider:status-updated', {
        approvalStatus: 'Approved',
        user: updated
      });
      return res.status(200).json({
        success: true,
        message: `${updated.name} has been approved and notified via email.`,
        provider: updated
      });
    } catch (err) {
      return next(err);
    }
  },

  async rejectProvider(req, res, next) {
    try {
      const updated = await authService.adminReviewProvider({
        adminId: req.user.id,
        adminName: req.user.name,
        providerId: req.params.id,
        decision: 'Rejected',
        reason: req.body?.reason,
        originHint: extractRequestOrigin(req)
      });
      emitToUser(updated.id, 'provider:status-updated', {
        approvalStatus: 'Rejected',
        rejectionReason: updated.rejectionReason,
        user: updated
      });
      return res.status(200).json({
        success: true,
        message: `Application for ${updated.name} was rejected and the applicant has been notified.`,
        provider: updated
      });
    } catch (err) {
      return next(err);
    }
  },

  async toggleProviderStatus(req, res, next) {
    try {
      const updated = await adminService.toggleUserAccountStatus({
        admin: req.user,
        userId: req.params.id,
        expectedRole: 'Provider',
        isActive: req.body?.isActive,
        reason: req.body?.reason
      });
      return res.status(200).json({
        success: true,
        message: updated.isActive
          ? `${updated.businessName || updated.name} has been reactivated.`
          : `${updated.businessName || updated.name} has been suspended.`,
        provider: updated
      });
    } catch (err) {
      return next(err);
    }
  },

  async listCustomers(req, res, next) {
    try {
      const data = await adminService.listCustomers({
        search: req.query?.search,
        accountStatus: req.query?.accountStatus,
        emailVerified: req.query?.emailVerified,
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

  async getCustomerDetail(req, res, next) {
    try {
      const data = await adminService.getCustomerDetail(req.params.id);
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async toggleCustomerStatus(req, res, next) {
    try {
      const updated = await adminService.toggleUserAccountStatus({
        admin: req.user,
        userId: req.params.id,
        expectedRole: 'Customer',
        isActive: req.body?.isActive,
        reason: req.body?.reason
      });
      return res.status(200).json({
        success: true,
        message: updated.isActive
          ? `${updated.name} has been reactivated.`
          : `${updated.name} has been suspended.`,
        customer: updated
      });
    } catch (err) {
      return next(err);
    }
  },

  async listBookings(req, res, next) {
    try {
      const data = await adminService.listBookings({
        search: req.query?.search,
        status: req.query?.status,
        category: req.query?.category,
        city: req.query?.city,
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

  async getBookingDetail(req, res, next) {
    try {
      const data = await adminService.getBookingDetail(req.params.id);
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateBookingStatus(req, res, next) {
    try {
      const booking = await bookingService.adminUpdateBookingStatus({
        admin: req.user,
        bookingId: req.params.id,
        status: req.body?.status,
        note: req.body?.note
      });
      return res.status(200).json({
        success: true,
        message: `Booking ${booking.trackingId} transitioned to ${booking.status}.`,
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
        message: `Booking ${booking.trackingId} cancelled by Admin.`,
        booking
      });
    } catch (err) {
      return next(err);
    }
  },

  async listCategories(_req, res, next) {
    try {
      const categories = await adminService.listCategories();
      return res.status(200).json({
        success: true,
        categories
      });
    } catch (err) {
      return next(err);
    }
  },

  async createCategory(req, res, next) {
    try {
      const category = await adminService.createCategory({
        admin: req.user,
        payload: req.body
      });
      return res.status(201).json({
        success: true,
        message: `Category "${category.name}" created.`,
        category
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateCategory(req, res, next) {
    try {
      const category = await adminService.updateCategory({
        admin: req.user,
        categoryId: req.params.id,
        payload: req.body
      });
      return res.status(200).json({
        success: true,
        message: `Category "${category.name}" updated.`,
        category
      });
    } catch (err) {
      return next(err);
    }
  },

  async deleteCategory(req, res, next) {
    try {
      const result = await adminService.deleteCategory({
        admin: req.user,
        categoryId: req.params.id
      });
      return res.status(200).json({
        success: true,
        message: 'Category deleted.',
        ...result
      });
    } catch (err) {
      return next(err);
    }
  },

  async listServices(req, res, next) {
    try {
      const services = await adminService.listServices({
        categoryId: req.query?.categoryId,
        search: req.query?.search,
        includeInactive: true
      });
      return res.status(200).json({
        success: true,
        services
      });
    } catch (err) {
      return next(err);
    }
  },

  async createService(req, res, next) {
    try {
      const service = await adminService.createService({
        admin: req.user,
        payload: req.body,
        uploadedFile: req.file || null
      });
      return res.status(201).json({
        success: true,
        message: `Service "${service.title}" created.`,
        service
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateService(req, res, next) {
    try {
      const service = await adminService.updateService({
        admin: req.user,
        serviceId: req.params.id,
        payload: req.body,
        uploadedFile: req.file || null
      });
      return res.status(200).json({
        success: true,
        message: `Service "${service.title}" updated.`,
        service
      });
    } catch (err) {
      return next(err);
    }
  },

  async deleteService(req, res, next) {
    try {
      const result = await adminService.deleteService({
        admin: req.user,
        serviceId: req.params.id
      });
      return res.status(200).json({
        success: true,
        message: 'Service deleted.',
        ...result
      });
    } catch (err) {
      return next(err);
    }
  },

  async listTransactions(req, res, next) {
    try {
      const data = await adminService.listTransactions({
        search: req.query?.search,
        status: req.query?.status,
        startDate: req.query?.startDate,
        endDate: req.query?.endDate,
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

  async getReports(req, res, next) {
    try {
      const data = await adminService.getReports({
        startDate: req.query?.startDate,
        endDate: req.query?.endDate,
        category: req.query?.category,
        city: req.query?.city
      });
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async exportReportCsv(req, res, next) {
    try {
      const { filename, csv } = await adminService.exportReportCsv({
        type: req.query?.type,
        startDate: req.query?.startDate,
        endDate: req.query?.endDate,
        category: req.query?.category,
        city: req.query?.city
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(csv);
    } catch (err) {
      return next(err);
    }
  },

  async listNotifications(req, res, next) {
    try {
      const data = await adminService.listAdminNotifications(req.user.id);
      return res.status(200).json({
        success: true,
        ...data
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

  async listActivities(req, res, next) {
    try {
      const data = await adminService.listActivities({
        page: req.query?.page,
        limit: req.query?.limit,
        action: req.query?.action
      });
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async listReceipts(req, res, next) {
    try {
      const data = await adminService.listReceipts({
        search: req.query?.search,
        status: req.query?.status,
        page: req.query?.page,
        limit: req.query?.limit,
        originHint: extractRequestOrigin(req)
      });
      return res.status(200).json({
        success: true,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async regenerateReceipt(req, res, next) {
    try {
      const data = await adminService.regenerateReceipt({
        admin: req.user,
        bookingId: req.params.bookingId,
        originHint: extractRequestOrigin(req)
      });
      return res.status(200).json({
        success: true,
        message: `Generated a fresh QR tracking token for ${data.booking.trackingId}. Previous QR link is now invalid.`,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  },

  async revokeReceipt(req, res, next) {
    try {
      const data = await adminService.revokeReceipt({
        admin: req.user,
        bookingId: req.params.bookingId,
        reason: req.body?.reason
      });
      return res.status(200).json({
        success: true,
        message: `QR tracking link for ${data.booking.trackingId} has been revoked.`,
        ...data
      });
    } catch (err) {
      return next(err);
    }
  }
};
