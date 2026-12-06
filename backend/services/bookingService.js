import { BookingModel } from '../models/Booking.js';
import { BookingReceiptModel } from '../models/BookingReceipt.js';
import { NotificationModel } from '../models/Notification.js';
import { UserModel, sanitizeUser } from '../models/User.js';
import { ServiceModel } from '../models/Service.js';
import { ServiceCategoryModel } from '../models/ServiceCategory.js';
import { WalletTransactionModel } from '../models/WalletTransaction.js';
import { ActivityLogModel } from '../models/ActivityLog.js';
import { qrService } from './qrService.js';
import { emitToUser, emitToRole, emitPublicTrackingUpdate } from '../sockets/socketHandler.js';

export const SAHULAT_SERVICES = [
  {
    id: 'home-cleaning',
    slug: 'home-cleaning',
    title: 'Home Cleaning',
    category: 'Home Cleaning',
    duration: '3–4 hrs',
    price: 3500,
    description: 'Deep kitchen and bath scrubs, weekly upkeep, and spotless move-out resets.'
  },
  {
    id: 'plumbing',
    slug: 'plumbing',
    title: 'Plumbing & Leak Repair',
    category: 'Plumbing & Leak Repair',
    duration: '45–90 mins',
    price: 1500,
    description: 'Active pipe leaks, stubborn drains, motor valves, and dripping taps sorted fast.'
  },
  {
    id: 'electrical',
    slug: 'electrical',
    title: 'Electrical & Wiring',
    category: 'Electrical & Wiring',
    duration: '1–2 hrs',
    price: 1800,
    description: 'Tripping breakers, UPS & inverter wiring, sockets, and safety inspections.'
  },
  {
    id: 'ac-repair',
    slug: 'ac-repair',
    title: 'AC Servicing & HVAC',
    category: 'AC Servicing & HVAC',
    duration: '1–2 hrs',
    price: 2500,
    description: 'Master jet-wash coil servicing, gas pressure check, and cooling repairs.'
  },
  {
    id: 'appliance-repair',
    slug: 'appliance-repair',
    title: 'Appliance Repair',
    category: 'Appliance Repair',
    duration: '1–2 hrs',
    price: 2000,
    description: 'Refrigerators, washing machines, microwaves, and dispenser diagnostics at home.'
  },
  {
    id: 'painting',
    slug: 'painting',
    title: 'Interior & Exterior Painting',
    category: 'Interior & Exterior Painting',
    duration: '1–2 days',
    price: 6500,
    description: 'Clean room repaints, damp-wall treatment, and neat protective finishes.'
  },
  {
    id: 'home-tutor',
    slug: 'home-tutor',
    title: 'Home Tutor',
    category: 'Home Tutor',
    duration: '1–2 hrs',
    price: 2000,
    description: 'Patient 1-on-1 home tutors for school subjects, Matric/FSc, and O/A levels.'
  },
  {
    id: 'doctor-appointment',
    slug: 'doctor-appointment',
    title: 'Doctor Appointment',
    category: 'Doctor Appointment',
    duration: '45–60 mins',
    price: 3500,
    description: 'PMDC-licensed family physicians for unhurried residential home checkups.'
  }
];

const CATEGORY_MATCH_ALIASES = {
  cleaning: ['Home Cleaning'],
  plumbing: ['Plumbing & Leak Repair', 'Plumbing'],
  electrical: ['Electrical & Wiring', 'Electrical'],
  ac_repair: ['AC Servicing & HVAC', 'AC Repair'],
  appliances: ['Appliance Repair'],
  painting: ['Interior & Exterior Painting', 'Painting'],
  tutoring: ['Home Tutor'],
  healthcare: ['Doctor Appointment']
};

const VALID_PROVIDER_TRANSITIONS = {
  Accepted: 'On the way',
  'On the way': 'In Progress',
  'In Progress': 'Completed'
};

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function createAndEmitNotification({
  userId,
  type,
  title,
  message,
  bookingId,
  trackingId
}) {
  const notification = await NotificationModel.create({
    userId,
    type,
    title,
    message,
    bookingId,
    trackingId
  });
  emitToUser(userId, 'notification:new', notification);
  return notification;
}

async function notifyAdmins({ type, title, message, bookingId = null, trackingId = null }) {
  const admins = await UserModel.findAdmins();
  await Promise.all(
    admins.map((admin) =>
      createAndEmitNotification({
        userId: admin.id,
        type,
        title,
        message,
        bookingId,
        trackingId
      })
    )
  );
}

async function recordSettlementIfCompleted(booking) {
  if (!booking || booking.status !== 'Completed') return null;
  const result = await WalletTransactionModel.recordForCompletedBooking(booking);
  if (result?.created && result.transaction) {
    emitToRole('Admin', 'admin:transaction-created', result.transaction);
  }
  return result?.transaction || null;
}

async function broadcastPublicTracking(booking) {
  if (!booking?.id) return null;
  const receiptRes = await BookingReceiptModel.createOrGetForBooking(booking);
  const receipt = receiptRes?.receipt;
  if (receipt && receipt.status === 'Active') {
    const safePayload = qrService.buildPublicTrackingPayload(booking, receipt);
    emitPublicTrackingUpdate(receipt.publicToken, safePayload);
  }
  return receipt;
}

export const bookingService = {
  async listCatalogServices() {
    const [categories, dbServices] = await Promise.all([
      ServiceCategoryModel.findAll({ includeInactive: false }),
      ServiceModel.findAll({ includeInactive: false })
    ]);

    const activeCategoryIds = new Set(categories.map((c) => c.id));
    const filteredServices = dbServices
      .filter((s) => activeCategoryIds.has(s.categoryId))
      .map((s) => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        category: s.categoryName,
        categoryId: s.categoryId,
        duration: s.duration,
        price: s.price,
        description: s.description,
        imageUrl: s.imageUrl || '',
        isActive: s.isActive
      }));

    return {
      services: filteredServices,
      categories
    };
  },

  async listVerifiedProviders({ category = '', city = '' } = {}) {
    const approvedProviders = await UserModel.findProviders({ status: 'Approved' });
    const verifiedOnly = approvedProviders.filter(
      (p) => p.isVerified && p.isEmailVerified && p.isActive !== false
    );

    const catLower = String(category || '').trim().toLowerCase();
    const cityLower = String(city || '').trim().toLowerCase();

    return verifiedOnly
      .filter((provider) => {
        if (cityLower && !(provider.city || '').toLowerCase().includes(cityLower)) {
          return false;
        }
        if (catLower && catLower !== 'all') {
          const aliases = CATEGORY_MATCH_ALIASES[catLower] || [category];
          const providerCats = (provider.serviceCategory || '').toLowerCase();
          const matched = aliases.some((alias) =>
            providerCats.includes(String(alias).toLowerCase())
          );
          if (!matched) return false;
        }
        return true;
      })
      .map((p) => ({
        id: p.id,
        name: p.name,
        businessName: p.businessName || p.name,
        serviceCategory: p.serviceCategory,
        city: p.city,
        area: p.area,
        shortDescription: p.shortDescription,
        approvalStatus: p.approvalStatus,
        isVerified: p.isVerified
      }));
  },

  async createBooking({ customer, payload }) {
    if (!customer || customer.role !== 'Customer') {
      throw createHttpError(403, 'Only Customers can create service bookings.');
    }

    const {
      providerId,
      serviceId,
      serviceCategory,
      serviceTitle,
      visitType = 'single',
      description = '',
      address,
      scheduledDate,
      scheduledTime,
      estimatedPrice
    } = payload || {};

    if (!providerId) {
      throw createHttpError(400, 'Please select a verified service provider.');
    }
    if (!serviceTitle || !String(serviceTitle).trim()) {
      throw createHttpError(400, 'Please select a service.');
    }
    if (!address || String(address).trim().length < 5) {
      throw createHttpError(400, 'Please enter a complete service street address.');
    }
    if (!scheduledDate || !scheduledTime) {
      throw createHttpError(400, 'Please choose a preferred date and arrival window.');
    }

    const providerRaw = await UserModel.findById(providerId);
    const provider = sanitizeUser(providerRaw);

    if (!provider || provider.role !== 'Provider') {
      throw createHttpError(404, 'Selected provider could not be found.');
    }
    if (provider.approvalStatus !== 'Approved' || !provider.isVerified || provider.isActive === false) {
      throw createHttpError(
        403,
        'Selected provider is not verified or active to accept bookings.'
      );
    }

    const { services: activeDbServices } = await this.listCatalogServices();
    const lookupPool = activeDbServices.length > 0 ? activeDbServices : SAHULAT_SERVICES;
    const catalogMatch = lookupPool.find(
      (s) =>
        s.id === serviceId ||
        s.slug === serviceId ||
        s.title.toLowerCase() === String(serviceTitle).trim().toLowerCase()
    );

    const resolvedCategory =
      String(serviceCategory || '').trim() ||
      catalogMatch?.category ||
      provider.serviceCategory;
    const resolvedPrice =
      Number(estimatedPrice) > 0
        ? Number(estimatedPrice)
        : catalogMatch?.price || 2000;

    const booking = await BookingModel.create({
      customerId: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone || '',
      providerId: provider.id,
      providerName: provider.name,
      providerBusinessName: provider.businessName || provider.name,
      providerPhone: provider.phone || '',
      serviceId: catalogMatch?.id || serviceId || '',
      serviceCategory: resolvedCategory,
      serviceTitle: String(serviceTitle).trim(),
      visitType: ['single', 'biweekly', 'monthly'].includes(visitType)
        ? visitType
        : 'single',
      description: String(description || '').trim(),
      city: customer.city || provider.city || '',
      area: customer.area || provider.area || '',
      address: String(address).trim(),
      scheduledDate: String(scheduledDate).trim(),
      scheduledTime: String(scheduledTime).trim(),
      estimatedPrice: resolvedPrice
    });

    await BookingReceiptModel.createOrGetForBooking(booking);

    await createAndEmitNotification({
      userId: provider.id,
      type: 'booking_requested',
      title: `New Booking Request (${booking.trackingId})`,
      message: `${customer.name} requested ${booking.serviceTitle} for ${booking.scheduledDate} (${booking.scheduledTime}).`,
      bookingId: booking.id,
      trackingId: booking.trackingId
    });

    await notifyAdmins({
      type: 'booking_requested',
      title: `New Booking Created (${booking.trackingId})`,
      message: `${customer.name} booked ${booking.serviceTitle} with ${provider.businessName || provider.name}.`,
      bookingId: booking.id,
      trackingId: booking.trackingId
    });

    emitToUser(provider.id, 'booking:created', booking);
    emitToUser(customer.id, 'booking:created', booking);
    emitToRole('Admin', 'admin:booking-created', booking);

    return booking;
  },

  async listMyBookings(user) {
    if (user.role === 'Customer') {
      return BookingModel.findByCustomerId(user.id);
    }
    if (user.role === 'Provider') {
      return BookingModel.findByProviderId(user.id);
    }
    if (user.role === 'Admin') {
      return BookingModel.findAll();
    }
    throw createHttpError(403, 'Access denied.');
  },

  async getBookingById({ user, bookingId }) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }

    const isOwner =
      user.role === 'Admin' ||
      booking.customerId === user.id ||
      booking.providerId === user.id;

    if (!isOwner) {
      throw createHttpError(403, 'Access denied. You do not own this booking.');
    }

    return booking;
  },

  async acceptBooking({ provider, bookingId }) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    if (booking.providerId !== provider.id) {
      throw createHttpError(403, 'Access denied. You are not assigned to this booking.');
    }
    if (booking.status !== 'Requested') {
      throw createHttpError(
        400,
        `Cannot accept a booking with status "${booking.status}".`
      );
    }

    const updated = await BookingModel.appendStatusTransition(booking.id, {
      nextStatus: 'Accepted',
      changedBy: provider.id,
      changedByRole: 'Provider',
      note: 'Provider accepted the booking request.'
    });

    await createAndEmitNotification({
      userId: updated.customerId,
      type: 'booking_accepted',
      title: `Booking Accepted (${updated.trackingId})`,
      message: `${updated.providerBusinessName || updated.providerName} accepted your ${updated.serviceTitle} booking.`,
      bookingId: updated.id,
      trackingId: updated.trackingId
    });

    await broadcastPublicTracking(updated);

    emitToUser(updated.customerId, 'booking:updated', updated);
    emitToUser(updated.providerId, 'booking:updated', updated);
    emitToRole('Admin', 'admin:booking-updated', updated);
    return updated;
  },

  async rejectBooking({ provider, bookingId, reason }) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    if (booking.providerId !== provider.id) {
      throw createHttpError(403, 'Access denied. You are not assigned to this booking.');
    }
    if (booking.status !== 'Requested') {
      throw createHttpError(
        400,
        `Cannot reject a booking with status "${booking.status}".`
      );
    }

    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) {
      throw createHttpError(400, 'Please provide a brief reason for declining this request.');
    }

    const updated = await BookingModel.appendStatusTransition(booking.id, {
      nextStatus: 'Rejected',
      changedBy: provider.id,
      changedByRole: 'Provider',
      note: cleanReason,
      extraFields: { rejectionReason: cleanReason }
    });

    await createAndEmitNotification({
      userId: updated.customerId,
      type: 'booking_rejected',
      title: `Booking Declined (${updated.trackingId})`,
      message: `${updated.providerBusinessName || updated.providerName} could not accept ${updated.trackingId}: ${cleanReason}`,
      bookingId: updated.id,
      trackingId: updated.trackingId
    });

    await broadcastPublicTracking(updated);

    emitToUser(updated.customerId, 'booking:updated', updated);
    emitToUser(updated.providerId, 'booking:updated', updated);
    emitToRole('Admin', 'admin:booking-updated', updated);
    return updated;
  },

  async updateBookingStatus({ provider, bookingId, status, note = '' }) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    if (booking.providerId !== provider.id) {
      throw createHttpError(403, 'Access denied. You are not assigned to this booking.');
    }

    const expectedNext = VALID_PROVIDER_TRANSITIONS[booking.status];
    if (!expectedNext || expectedNext !== status) {
      throw createHttpError(
        400,
        `Invalid status transition from "${booking.status}" to "${status}".`
      );
    }

    const updated = await BookingModel.appendStatusTransition(booking.id, {
      nextStatus: status,
      changedBy: provider.id,
      changedByRole: 'Provider',
      note: String(note || '').trim() || `Status updated to ${status}.`
    });

    await recordSettlementIfCompleted(updated);

    await createAndEmitNotification({
      userId: updated.customerId,
      type: 'booking_status_updated',
      title: `Booking ${status} (${updated.trackingId})`,
      message: `Your ${updated.serviceTitle} booking is now "${status}".`,
      bookingId: updated.id,
      trackingId: updated.trackingId
    });

    if (status === 'Completed') {
      await notifyAdmins({
        type: 'booking_completed',
        title: `Booking Completed (${updated.trackingId})`,
        message: `${updated.serviceTitle} was completed and simulated payment of PKR ${updated.estimatedPrice} settled.`,
        bookingId: updated.id,
        trackingId: updated.trackingId
      });
    }

    await broadcastPublicTracking(updated);

    emitToUser(updated.customerId, 'booking:updated', updated);
    emitToUser(updated.providerId, 'booking:updated', updated);
    emitToRole('Admin', 'admin:booking-updated', updated);
    return updated;
  },

  async adminUpdateBookingStatus({ admin, bookingId, status, note = '' }) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }

    const allowedSteps = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'];
    const currentIdx = allowedSteps.indexOf(booking.status);
    const targetIdx = allowedSteps.indexOf(status);

    if (currentIdx === -1 || targetIdx !== currentIdx + 1) {
      throw createHttpError(
        400,
        `Invalid status transition from "${booking.status}" to "${status}".`
      );
    }

    const cleanNote =
      String(note || '').trim() || `Admin updated booking status to ${status}.`;

    const updated = await BookingModel.appendStatusTransition(booking.id, {
      nextStatus: status,
      changedBy: admin.id,
      changedByRole: 'Admin',
      note: cleanNote
    });

    await recordSettlementIfCompleted(updated);

    await Promise.all([
      createAndEmitNotification({
        userId: updated.customerId,
        type: 'booking_status_updated',
        title: `Booking ${status} (${updated.trackingId})`,
        message: `Admin updated your ${updated.serviceTitle} booking status to "${status}".`,
        bookingId: updated.id,
        trackingId: updated.trackingId
      }),
      createAndEmitNotification({
        userId: updated.providerId,
        type: 'booking_status_updated',
        title: `Booking ${status} (${updated.trackingId})`,
        message: `Admin updated booking ${updated.trackingId} status to "${status}".`,
        bookingId: updated.id,
        trackingId: updated.trackingId
      })
    ]);

    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'booking_status_updated',
      targetType: 'Booking',
      targetId: updated.id,
      targetLabel: updated.trackingId,
      details: `${updated.trackingId} transitioned from ${booking.status} to ${status}.`
    });

    await broadcastPublicTracking(updated);

    emitToUser(updated.customerId, 'booking:updated', updated);
    emitToUser(updated.providerId, 'booking:updated', updated);
    emitToRole('Admin', 'admin:booking-updated', updated);
    return updated;
  },

  async cancelBooking({ user, bookingId, reason = '' }) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }

    const isCustomer = user.role === 'Customer' && booking.customerId === user.id;
    const isProvider = user.role === 'Provider' && booking.providerId === user.id;
    const isAdmin = user.role === 'Admin';

    if (!isCustomer && !isProvider && !isAdmin) {
      throw createHttpError(403, 'Access denied. You do not own this booking.');
    }

    if (isCustomer && !['Requested', 'Accepted'].includes(booking.status)) {
      throw createHttpError(
        400,
        `Customers can only cancel bookings in "Requested" or "Accepted" status (currently "${booking.status}").`
      );
    }

    if (isProvider && !['Accepted', 'On the way'].includes(booking.status)) {
      throw createHttpError(
        400,
        `Providers can only cancel bookings in "Accepted" or "On the way" status (currently "${booking.status}").`
      );
    }

    if (isAdmin && !['Requested', 'Accepted', 'On the way', 'In Progress'].includes(booking.status)) {
      throw createHttpError(
        400,
        `Cannot cancel a booking with status "${booking.status}".`
      );
    }

    const cleanReason =
      String(reason || '').trim() || `Cancelled by ${user.role}.`;

    const updated = await BookingModel.appendStatusTransition(booking.id, {
      nextStatus: 'Cancelled',
      changedBy: user.id,
      changedByRole: user.role,
      note: cleanReason,
      extraFields: { cancellationReason: cleanReason }
    });

    if (isAdmin) {
      await Promise.all([
        createAndEmitNotification({
          userId: updated.customerId,
          type: 'booking_cancelled',
          title: `Booking Cancelled (${updated.trackingId})`,
          message: `${updated.trackingId} was cancelled by Sahulat Admin: ${cleanReason}`,
          bookingId: updated.id,
          trackingId: updated.trackingId
        }),
        createAndEmitNotification({
          userId: updated.providerId,
          type: 'booking_cancelled',
          title: `Booking Cancelled (${updated.trackingId})`,
          message: `${updated.trackingId} was cancelled by Sahulat Admin: ${cleanReason}`,
          bookingId: updated.id,
          trackingId: updated.trackingId
        })
      ]);
      await ActivityLogModel.record({
        actorId: user.id,
        actorName: user.name,
        actorRole: 'Admin',
        action: 'booking_cancelled',
        targetType: 'Booking',
        targetId: updated.id,
        targetLabel: updated.trackingId,
        details: `Cancelled ${updated.trackingId}: ${cleanReason}`
      });
    } else {
      const recipientId = isCustomer ? updated.providerId : updated.customerId;
      await createAndEmitNotification({
        userId: recipientId,
        type: 'booking_cancelled',
        title: `Booking Cancelled (${updated.trackingId})`,
        message: `${updated.trackingId} was cancelled by ${user.name} (${user.role}): ${cleanReason}`,
        bookingId: updated.id,
        trackingId: updated.trackingId
      });
      await notifyAdmins({
        type: 'booking_cancelled',
        title: `Booking Cancelled (${updated.trackingId})`,
        message: `${updated.trackingId} was cancelled by ${user.name} (${user.role}).`,
        bookingId: updated.id,
        trackingId: updated.trackingId
      });
    }

    await broadcastPublicTracking(updated);

    emitToUser(updated.customerId, 'booking:updated', updated);
    emitToUser(updated.providerId, 'booking:updated', updated);
    emitToRole('Admin', 'admin:booking-updated', updated);
    return updated;
  },

  async getBookingReceipt({ user, bookingId, originHint }) {
    const booking = await this.getBookingById({ user, bookingId });
    const receiptRes = await BookingReceiptModel.createOrGetForBooking(booking);
    const receipt = receiptRes?.receipt;
    if (!receipt) {
      throw createHttpError(500, 'Unable to prepare booking QR receipt.');
    }
    const trackingUrl = qrService.resolveTrackingUrl(receipt.publicToken, originHint);
    const { qrDataUrl, qrSvg } = await qrService.generateQrAssets(trackingUrl);
    return {
      booking,
      receipt,
      trackingUrl,
      qrDataUrl,
      qrSvg
    };
  },

  async listMyReceipts({ user, originHint }) {
    const bookings = await this.listMyBookings(user);
    const results = await Promise.all(
      bookings.map(async (booking) => {
        const res = await BookingReceiptModel.createOrGetForBooking(booking);
        const receipt = res?.receipt;
        const trackingUrl = qrService.resolveTrackingUrl(receipt.publicToken, originHint);
        const { qrDataUrl } = await qrService.generateQrAssets(trackingUrl);
        return {
          booking,
          receipt,
          trackingUrl,
          qrDataUrl
        };
      })
    );
    return results;
  },

  async downloadBookingReceipt({ user, bookingId, format = 'svg', originHint }) {
    const booking = await this.getBookingById({ user, bookingId });
    const receiptRes = await BookingReceiptModel.createOrGetForBooking(booking);
    const receipt = receiptRes?.receipt;
    if (!receipt || receipt.status === 'Revoked') {
      throw createHttpError(410, 'This QR receipt has been revoked. Please regenerate a fresh receipt.');
    }
    const trackingUrl = qrService.resolveTrackingUrl(receipt.publicToken, originHint);
    if (String(format).toLowerCase() === 'png') {
      const buffer = await qrService.generateQrPngBuffer(trackingUrl);
      return {
        contentType: 'image/png',
        filename: `${booking.trackingId}-qr.png`,
        content: buffer
      };
    }
    const svg = await qrService.generatePrintableReceiptSvg({
      booking,
      receipt,
      trackingUrl
    });
    return {
      contentType: 'image/svg+xml; charset=utf-8',
      filename: `${booking.trackingId}-receipt.svg`,
      content: svg
    };
  },

  async getPublicTrackingByToken(token) {
    const cleanToken = String(token || '').trim();
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(cleanToken)) {
      throw createHttpError(404, 'Booking tracking link not found.');
    }
    const receipt = await BookingReceiptModel.findByPublicToken(cleanToken);
    if (!receipt) {
      throw createHttpError(404, 'Booking tracking link not found.');
    }
    if (receipt.status === 'Revoked') {
      throw createHttpError(
        410,
        'This QR tracking link has been revoked or replaced. Please use the latest booking receipt.'
      );
    }
    const booking = await BookingModel.findById(receipt.bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking record could not be found.');
    }
    return qrService.buildPublicTrackingPayload(booking, receipt);
  },

  async getMyWallet({ user, search = '', status = '', page = 1, limit = 25 }) {
    const freshUserRaw = await UserModel.findById(user.id);
    const freshUser = sanitizeUser(freshUserRaw);
    const ledger = await WalletTransactionModel.findByUser({
      userId: user.id,
      role: user.role,
      search,
      status,
      page,
      limit
    });
    return {
      walletBalance: freshUser?.walletBalance ?? 0,
      role: user.role,
      ...ledger
    };
  },

  async topUpCustomerWallet({ user, amount }) {
    if (!user || user.role !== 'Customer') {
      throw createHttpError(403, 'Only Customers can top up their simulated wallet.');
    }
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 100 || numericAmount > 100000) {
      throw createHttpError(400, 'Please enter a valid top-up amount between PKR 100 and PKR 100,000.');
    }
    const current = await UserModel.findById(user.id);
    if (!current) {
      throw createHttpError(404, 'Customer account not found.');
    }
    const nextBalance = Math.round((Number(current.walletBalance) || 0) + numericAmount);
    const updated = await UserModel.updateById(user.id, { walletBalance: nextBalance });
    return {
      walletBalance: nextBalance,
      user: sanitizeUser(updated)
    };
  }
};
