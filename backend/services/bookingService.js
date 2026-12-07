import crypto from 'node:crypto';
import { BookingModel } from '../models/Booking.js';
import { BookingReceiptModel } from '../models/BookingReceipt.js';
import { NotificationModel } from '../models/Notification.js';
import { UserModel, sanitizeUser, STANDARD_AVAILABILITY_SLOTS } from '../models/User.js';
import { ServiceModel } from '../models/Service.js';
import { ServiceCategoryModel } from '../models/ServiceCategory.js';
import { WalletTransactionModel } from '../models/WalletTransaction.js';
import { ActivityLogModel } from '../models/ActivityLog.js';
import { ReviewModel } from '../models/Review.js';
import { qrService } from './qrService.js';
import {
  emitNotification,
  emitBookingCreated,
  emitBookingStatusUpdated
} from '../sockets/socketServer.js';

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
    price: 3000,
    description: 'Patient 1-on-1 home tutors for Math, Quran, Coding, and O/A levels.'
  },
  {
    id: 'doctor-appointment',
    slug: 'doctor-appointment',
    title: 'Doctor Appointment',
    category: 'Doctor Appointment',
    duration: '45–60 mins',
    price: 1500,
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

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getDayShortName(dateStr) {
  const clean = String(dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return '';
  const dt = new Date(`${clean}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return '';
  return WEEKDAY_NAMES[dt.getUTCDay()] || '';
}

function createHttpError(statusCode, message, extras = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (extras.code) err.code = extras.code;
  if (extras.data) err.data = extras.data;
  return err;
}

async function createPersistentNotification({
  userId,
  type,
  title,
  message,
  bookingId = null,
  trackingId = null
}) {
  if (!userId) return null;
  const created = await NotificationModel.create({
    userId,
    type,
    title,
    message,
    bookingId,
    trackingId
  });
  emitNotification(userId, created);
  return created;
}

async function notifyAdmins({ type, title, message, bookingId = null, trackingId = null }) {
  const admins = await UserModel.findAdmins();
  await Promise.all(
    admins.map((admin) =>
      createPersistentNotification({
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

/**
 * Settle provider simulated earnings (90% of booking amount after 10% platform fee)
 * idempotently once a booking is BOTH Completed and Paid.
 */
async function settleProviderEarningIfEligible(booking) {
  if (!booking?.id || booking.status !== 'Completed' || booking.paymentStatus !== 'Paid') {
    return null;
  }

  const existing = await WalletTransactionModel.findBookingTransaction(booking.id, 'EARNING');
  if (existing) return existing;

  const amount = Math.max(0, Math.round(Number(booking.estimatedPrice) || 0));
  const platformFee = Math.round(amount * 0.1);
  const providerEarning = Math.max(0, amount - platformFee);
  if (providerEarning <= 0) return null;

  const earningIdemKey = `earning:${booking.id}`;
  const existingByKey = await WalletTransactionModel.findByIdempotencyKey(earningIdemKey);
  if (existingByKey) return existingByKey;

  const credit = await UserModel.creditWalletAtomic(booking.providerId, providerEarning);
  if (!credit.ok) return null;

  const entryRes = await WalletTransactionModel.createEntry({
    idempotencyKey: earningIdemKey,
    transactionType: 'EARNING',
    bookingId: booking.id,
    trackingId: booking.trackingId,
    customerId: booking.customerId,
    customerName: booking.customerName,
    providerId: booking.providerId,
    providerName: booking.providerBusinessName || booking.providerName,
    serviceTitle: booking.serviceTitle,
    amount,
    previousBalance: credit.previousBalance,
    newBalance: credit.newBalance,
    platformFee,
    providerEarning,
    paymentMethod: 'Sahulat Wallet',
    paymentStatus: 'Completed',
    notes: `Provider payout (90%) settled for completed booking ${booking.trackingId}`
  });

  // If concurrent duplicate occurred, roll back extra provider credit
  if (!entryRes.created) {
    await UserModel.debitWalletAtomic(booking.providerId, providerEarning);
    return entryRes.transaction;
  }

  await createPersistentNotification({
    userId: booking.providerId,
    type: 'wallet_earning',
    title: `Earnings Credited (${booking.trackingId})`,
    message: `Rs. ${providerEarning.toLocaleString()} (payout after 10% platform fee) was credited to your earnings balance.`,
    bookingId: booking.id,
    trackingId: booking.trackingId
  });

  return entryRes.transaction;
}

/**
 * Automatically refund a Paid booking to the customer's simulated wallet on Rejection/Cancellation.
 */
async function refundCustomerIfPaid(booking, reason = 'Booking cancelled') {
  if (!booking?.id || booking.paymentStatus !== 'Paid') {
    return null;
  }

  const existingRefund = await WalletTransactionModel.findBookingTransaction(booking.id, 'REFUND');
  if (existingRefund) {
    await BookingModel.updatePaymentStatus(booking.id, { paymentStatus: 'Refunded' });
    return existingRefund;
  }

  const debitTxn = await WalletTransactionModel.findBookingTransaction(booking.id, 'DEBIT');
  const refundAmount = Math.max(
    0,
    Math.round(Number(debitTxn?.amount ?? booking.estimatedPrice) || 0)
  );
  if (refundAmount <= 0) return null;

  const refundIdemKey = `refund:${booking.id}`;
  const credit = await UserModel.creditWalletAtomic(booking.customerId, refundAmount);
  if (!credit.ok) return null;

  const platformFee = Math.round(refundAmount * 0.1);
  const entryRes = await WalletTransactionModel.createEntry({
    idempotencyKey: refundIdemKey,
    transactionType: 'REFUND',
    bookingId: booking.id,
    trackingId: booking.trackingId,
    customerId: booking.customerId,
    customerName: booking.customerName,
    providerId: booking.providerId,
    providerName: booking.providerBusinessName || booking.providerName,
    serviceTitle: booking.serviceTitle,
    amount: refundAmount,
    previousBalance: credit.previousBalance,
    newBalance: credit.newBalance,
    platformFee,
    providerEarning: 0,
    paymentMethod: 'Sahulat Wallet',
    paymentStatus: 'Completed',
    notes: `Automatic wallet refund for ${booking.trackingId}: ${reason}`
  });

  if (!entryRes.created) {
    await UserModel.debitWalletAtomic(booking.customerId, refundAmount);
    return entryRes.transaction;
  }

  await BookingModel.updatePaymentStatus(booking.id, { paymentStatus: 'Refunded' });

  await createPersistentNotification({
    userId: booking.customerId,
    type: 'wallet_refund',
    title: `Wallet Refunded (${booking.trackingId})`,
    message: `Rs. ${refundAmount.toLocaleString()} has been returned to your Sahulat Wallet. New balance: Rs. ${credit.newBalance.toLocaleString()}.`,
    bookingId: booking.id,
    trackingId: booking.trackingId
  });

  return entryRes.transaction;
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
    const [approvedProviders, allBookings] = await Promise.all([
      UserModel.findProviders({ status: 'Approved' }),
      BookingModel.findAll()
    ]);

    const verifiedOnly = approvedProviders.filter(
      (p) => p.isVerified && p.isEmailVerified && p.isActive !== false
    );

    const completedCounts = new Map();
    for (const b of allBookings) {
      if (b.status === 'Completed' && b.providerId) {
        completedCounts.set(b.providerId, (completedCounts.get(b.providerId) || 0) + 1);
      }
    }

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
        avatarUrl: p.avatarUrl || '',
        businessName: p.businessName || p.name,
        serviceCategory: p.serviceCategory,
        city: p.city,
        area: p.area,
        shortDescription: p.shortDescription,
        yearsExperience: p.yearsExperience || '',
        isAvailable: p.isAvailable !== false,
        workingHours: p.workingHours || '09:00 AM - 08:00 PM',
        availabilityDays: p.availabilityDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        availabilitySlots:
          Array.isArray(p.availabilitySlots) && p.availabilitySlots.length > 0
            ? p.availabilitySlots
            : STANDARD_AVAILABILITY_SLOTS,
        averageRating: Number(p.averageRating) || 0,
        totalReviews: Number(p.totalReviews) || 0,
        completedJobs: completedCounts.get(p.id) || 0,
        approvalStatus: p.approvalStatus,
        verificationStage: 'VERIFIED',
        verifiedAt: p.reviewedAt || null,
        isVerified: true
      }));
  },

  async getPublicProviderProfile(providerId) {
    const raw = await UserModel.findById(providerId);
    const provider = sanitizeUser(raw);
    if (!provider || provider.role !== 'Provider' || provider.isActive === false) {
      throw createHttpError(404, 'Provider profile not found.');
    }
    const isTrulyVerified =
      provider.approvalStatus === 'Approved' && provider.isVerified && provider.isEmailVerified;

    const [providerBookings, reviews] = await Promise.all([
      BookingModel.findByProviderId(provider.id),
      ReviewModel.findByProviderId(provider.id, { limit: 20 })
    ]);
    const completedJobs = providerBookings.filter((b) => b.status === 'Completed').length;

    return {
      id: provider.id,
      name: provider.name,
      avatarUrl: provider.avatarUrl || '',
      businessName: provider.businessName || provider.name,
      serviceCategory: provider.serviceCategory,
      city: provider.city,
      area: provider.area,
      shortDescription: provider.shortDescription,
      yearsExperience: provider.yearsExperience || '',
      isAvailable: provider.isAvailable !== false,
      workingHours: provider.workingHours || '09:00 AM - 08:00 PM',
      availabilityDays: provider.availabilityDays || [],
      availabilitySlots: provider.availabilitySlots || STANDARD_AVAILABILITY_SLOTS,
      averageRating: Number(provider.averageRating) || 0,
      totalReviews: Number(provider.totalReviews) || reviews.length,
      reviews,
      completedJobs,
      isVerified: isTrulyVerified,
      verificationStage: isTrulyVerified ? 'VERIFIED' : provider.verificationStage,
      verifiedAt: isTrulyVerified ? provider.reviewedAt : null,
      memberSince: provider.createdAt,
      documentsVerifiedCount: isTrulyVerified
        ? (provider.verificationDocuments || []).length
        : 0
    };
  },

  async getProviderSlots({ providerId, date = '' }) {
    const raw = await UserModel.findById(providerId);
    const provider = sanitizeUser(raw);
    if (
      !provider ||
      provider.role !== 'Provider' ||
      provider.approvalStatus !== 'Approved' ||
      !provider.isVerified ||
      provider.isActive === false
    ) {
      throw createHttpError(404, 'Verified provider not found.');
    }

    const cleanDate = String(date || '').trim();
    const dayName = cleanDate ? getDayShortName(cleanDate) : '';
    const allowedDays = Array.isArray(provider.availabilityDays)
      ? provider.availabilityDays
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const configuredSlots =
      Array.isArray(provider.availabilitySlots) && provider.availabilitySlots.length > 0
        ? provider.availabilitySlots
        : STANDARD_AVAILABILITY_SLOTS;

    const isDayAvailable =
      provider.isAvailable !== false && (!dayName || allowedDays.includes(dayName));

    let bookedSlots = [];
    if (cleanDate) {
      const providerBookings = await BookingModel.findByProviderId(provider.id);
      const set = new Set();
      for (const b of providerBookings) {
        if (
          b.scheduledDate === cleanDate &&
          !['Cancelled', 'Rejected'].includes(b.status) &&
          b.scheduledTime
        ) {
          set.add(b.scheduledTime);
        }
      }
      bookedSlots = [...set];
    }

    return {
      providerId: provider.id,
      date: cleanDate,
      dayName,
      isDayAvailable,
      availability: {
        isAvailable: provider.isAvailable !== false,
        workingHours: provider.workingHours || '09:00 AM - 08:00 PM',
        days: allowedDays,
        slots: configuredSlots
      },
      bookedSlots
    };
  },

  async createBooking({ customer, payload, idempotencyKey }) {
    if (!customer || customer.role !== 'Customer') {
      throw createHttpError(403, 'Only Customers can create service bookings.');
    }

    const cleanIdemKey = String(
      idempotencyKey || payload?.idempotencyKey || ''
    ).trim();

    if (cleanIdemKey) {
      const existingBooking = await BookingModel.findByIdempotencyKey(
        customer.id,
        cleanIdemKey
      );
      if (existingBooking) {
        const freshCustomer = sanitizeUser(await UserModel.findById(customer.id));
        const existingTxn = await WalletTransactionModel.findBookingTransaction(
          existingBooking.id,
          'DEBIT'
        );
        return {
          booking: existingBooking,
          transaction: existingTxn || null,
          walletBalance: freshCustomer?.walletBalance ?? 0,
          idempotentReplay: true
        };
      }
    }

    const {
      providerId,
      serviceId,
      serviceCategory,
      serviceTitle,
      visitType = 'single',
      description = '',
      address,
      city,
      area,
      scheduledDate,
      scheduledTime,
      payWithWallet = false,
      paymentIdempotencyKey = ''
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
    if (
      provider.approvalStatus !== 'Approved' ||
      !provider.isVerified ||
      !provider.isEmailVerified ||
      provider.isActive === false
    ) {
      throw createHttpError(
        403,
        'Selected provider is not verified or active to accept bookings.'
      );
    }

    const cleanDate = String(scheduledDate).trim();
    const cleanTime = String(scheduledTime).trim();

    if (provider.isAvailable === false) {
      throw createHttpError(
        409,
        `${provider.businessName || provider.name} is currently offline and not accepting new bookings.`
      );
    }

    const requestedDay = getDayShortName(cleanDate);
    const allowedDays = Array.isArray(provider.availabilityDays)
      ? provider.availabilityDays
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    if (requestedDay && !allowedDays.includes(requestedDay)) {
      throw createHttpError(
        409,
        `${provider.businessName || provider.name} is unavailable on ${requestedDay}. Please select an open working day.`
      );
    }

    const configuredSlots =
      Array.isArray(provider.availabilitySlots) && provider.availabilitySlots.length > 0
        ? provider.availabilitySlots
        : STANDARD_AVAILABILITY_SLOTS;
    if (!configuredSlots.includes(cleanTime)) {
      throw createHttpError(
        409,
        `The arrival window (${cleanTime}) is not offered by this provider.`
      );
    }

    const existingProviderBookings = await BookingModel.findByProviderId(provider.id);
    const slotConflict = existingProviderBookings.some(
      (b) =>
        b.scheduledDate === cleanDate &&
        b.scheduledTime === cleanTime &&
        !['Cancelled', 'Rejected'].includes(b.status)
    );
    if (slotConflict) {
      throw createHttpError(
        409,
        `This arrival window (${cleanTime}) on ${cleanDate} is already booked. Please choose another available slot.`
      );
    }

    // Server-authoritative catalog pricing (never trust client-manipulated negative/zero prices)
    const { services: activeDbServices } = await this.listCatalogServices();
    const lookupPool = activeDbServices.length > 0 ? activeDbServices : SAHULAT_SERVICES;
    const catalogMatch = lookupPool.find(
      (s) =>
        s.id === serviceId ||
        s.slug === serviceId ||
        s.title.toLowerCase() === String(serviceTitle).trim().toLowerCase()
    );

    const resolvedCategory =
      catalogMatch?.category ||
      String(serviceCategory || '').trim() ||
      provider.serviceCategory;
    const resolvedPrice = catalogMatch
      ? Math.max(0, Math.round(Number(catalogMatch.price) || 0))
      : Math.max(500, Math.round(Number(payload?.estimatedPrice) || 2000));

    // Pre-check wallet balance when customer chooses immediate wallet checkout
    if (payWithWallet) {
      const freshCustomerRaw = await UserModel.findById(customer.id);
      const currentBalance = Math.round(Number(freshCustomerRaw?.walletBalance) || 0);
      if (currentBalance < resolvedPrice) {
        throw createHttpError(
          400,
          `Insufficient Sahulat Wallet balance. Required: Rs. ${resolvedPrice.toLocaleString()}, Available: Rs. ${currentBalance.toLocaleString()}. Add balance to your wallet or choose "Pay Later".`,
          {
            code: 'INSUFFICIENT_WALLET_BALANCE',
            data: { required: resolvedPrice, available: currentBalance }
          }
        );
      }
    }

    const booking = await BookingModel.create({
      idempotencyKey: cleanIdemKey || undefined,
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
      serviceTitle: catalogMatch?.title || String(serviceTitle).trim(),
      visitType: ['single', 'biweekly', 'monthly'].includes(visitType)
        ? visitType
        : 'single',
      description: String(description || '').trim(),
      city: String(city || '').trim() || customer.city || provider.city || '',
      area: String(area || '').trim() || customer.area || provider.area || '',
      address: String(address).trim(),
      scheduledDate: String(scheduledDate).trim(),
      scheduledTime: String(scheduledTime).trim(),
      estimatedPrice: resolvedPrice
    });

    if (booking._idempotentReplay) {
      const cleanBooking = { ...booking };
      delete cleanBooking._idempotentReplay;
      const freshCustomer = sanitizeUser(await UserModel.findById(customer.id));
      const existingTxn = await WalletTransactionModel.findBookingTransaction(
        cleanBooking.id,
        'DEBIT'
      );
      return {
        booking: cleanBooking,
        transaction: existingTxn || null,
        walletBalance: freshCustomer?.walletBalance ?? 0,
        idempotentReplay: true
      };
    }

    await BookingReceiptModel.createOrGetForBooking(booking);

    let finalBooking = booking;
    let paymentTransaction = null;
    let walletBalance = customer.walletBalance ?? 0;

    if (payWithWallet) {
      const payKey =
        String(paymentIdempotencyKey || '').trim() || `pay-booking:${booking.id}`;
      const payResult = await this.payBookingWithWallet({
        customer,
        bookingId: booking.id,
        idempotencyKey: payKey
      });
      finalBooking = payResult.booking;
      paymentTransaction = payResult.transaction;
      walletBalance = payResult.walletBalance;
    } else {
      const freshCustomer = sanitizeUser(await UserModel.findById(customer.id));
      walletBalance = freshCustomer?.walletBalance ?? 0;
    }

    await createPersistentNotification({
      userId: provider.id,
      type: 'booking_requested',
      title: `New Booking Request (${finalBooking.trackingId})`,
      message: `${customer.name} requested ${finalBooking.serviceTitle} for ${finalBooking.scheduledDate} (${finalBooking.scheduledTime})${
        finalBooking.paymentStatus === 'Paid' ? ' · Paid via Sahulat Wallet' : ''
      }.`,
      bookingId: finalBooking.id,
      trackingId: finalBooking.trackingId
    });

    await notifyAdmins({
      type: 'booking_requested',
      title: `New Booking Created (${finalBooking.trackingId})`,
      message: `${customer.name} booked ${finalBooking.serviceTitle} with ${provider.businessName || provider.name} (Rs. ${resolvedPrice.toLocaleString()}).`,
      bookingId: finalBooking.id,
      trackingId: finalBooking.trackingId
    });

    emitBookingCreated(finalBooking);

    return {
      booking: finalBooking,
      transaction: paymentTransaction,
      walletBalance,
      idempotentReplay: false
    };
  },

  /**
   * Idempotent, atomic simulated wallet payment for a booking (Daraz Wallet UX).
   * Prevents double deductions on double-click, concurrent requests, or offline retry.
   */
  async payBookingWithWallet({ customer, bookingId, idempotencyKey }) {
    if (!customer || customer.role !== 'Customer') {
      throw createHttpError(403, 'Only Customers can pay for bookings from their wallet.');
    }

    const cleanKey = String(idempotencyKey || '').trim();
    if (cleanKey.length < 8 || cleanKey.length > 128) {
      throw createHttpError(
        400,
        'A valid unique Idempotency-Key (8-128 characters) is required for safe wallet payments.'
      );
    }

    // 1. Idempotency replay check BEFORE any balance mutation
    const existingByKey = await WalletTransactionModel.findByIdempotencyKey(cleanKey);
    if (existingByKey) {
      if (existingByKey.customerId !== customer.id) {
        throw createHttpError(409, 'Idempotency key conflict. Please generate a fresh payment key.');
      }
      const existingBooking = existingByKey.bookingId
        ? await BookingModel.findById(existingByKey.bookingId)
        : await BookingModel.findById(bookingId);
      const freshCustomer = sanitizeUser(await UserModel.findById(customer.id));
      return {
        idempotentReplay: true,
        alreadyPaid: true,
        booking: existingBooking,
        transaction: existingByKey,
        walletBalance: freshCustomer?.walletBalance ?? existingByKey.newBalance
      };
    }

    // 2. Ownership & status verification
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    if (booking.customerId !== customer.id) {
      throw createHttpError(403, 'Access denied. You can only pay for your own bookings.');
    }
    if (['Cancelled', 'Rejected'].includes(booking.status)) {
      throw createHttpError(
        400,
        `Cannot pay for a booking that is already "${booking.status}".`
      );
    }

    // 3. Check if this booking was already paid under a DIFFERENT idempotency key
    const existingBookingDebit = await WalletTransactionModel.findBookingTransaction(
      booking.id,
      'DEBIT'
    );
    if (booking.paymentStatus === 'Paid' || existingBookingDebit) {
      const freshCustomer = sanitizeUser(await UserModel.findById(customer.id));
      const syncedBooking =
        booking.paymentStatus !== 'Paid' && existingBookingDebit
          ? await BookingModel.updatePaymentStatus(booking.id, {
              paymentStatus: 'Paid',
              paymentTransactionId: existingBookingDebit.transactionId,
              paidAt: existingBookingDebit.paidAt
            })
          : booking;
      return {
        idempotentReplay: true,
        alreadyPaid: true,
        booking: syncedBooking,
        transaction: existingBookingDebit,
        walletBalance: freshCustomer?.walletBalance ?? 0
      };
    }

    // 4. Server-calculated exact deduction (never trust client-supplied balance or amount)
    const amount = Math.max(0, Math.round(Number(booking.estimatedPrice) || 0));
    if (amount <= 0) {
      throw createHttpError(400, 'This booking does not have a valid payable amount.');
    }

    // 5. Atomic server-side balance check & deduction
    const debit = await UserModel.debitWalletAtomic(customer.id, amount);
    if (!debit.ok) {
      if (debit.reason === 'INSUFFICIENT_BALANCE') {
        throw createHttpError(
          400,
          `Insufficient Sahulat Wallet balance. Required: Rs. ${amount.toLocaleString()}, Available: Rs. ${debit.currentBalance.toLocaleString()}.`,
          {
            code: 'INSUFFICIENT_WALLET_BALANCE',
            data: { required: amount, available: debit.currentBalance }
          }
        );
      }
      throw createHttpError(400, 'Unable to process wallet deduction.');
    }

    const platformFee = Math.round(amount * 0.1);
    const providerEarning = Math.max(0, amount - platformFee);

    // 6. Persist transaction with unique DB constraint on idempotencyKey + (bookingId, DEBIT)
    let txnRes;
    try {
      txnRes = await WalletTransactionModel.createEntry({
        idempotencyKey: cleanKey,
        transactionType: 'DEBIT',
        bookingId: booking.id,
        trackingId: booking.trackingId,
        customerId: customer.id,
        customerName: booking.customerName || customer.name,
        providerId: booking.providerId,
        providerName: booking.providerBusinessName || booking.providerName,
        serviceTitle: booking.serviceTitle,
        amount,
        previousBalance: debit.previousBalance,
        newBalance: debit.newBalance,
        platformFee,
        providerEarning,
        paymentMethod: 'Sahulat Wallet',
        paymentStatus: 'Completed',
        notes: `Wallet payment for booking ${booking.trackingId}`
      });
    } catch (err) {
      // Compensating rollback so customer never loses balance on DB write failure
      await UserModel.creditWalletAtomic(customer.id, amount);
      throw err;
    }

    // 7. Concurrent race recovery: if unique constraint caught a simultaneous payment, refund duplicate debit immediately
    if (!txnRes.created) {
      await UserModel.creditWalletAtomic(customer.id, amount);
      const freshCustomer = sanitizeUser(await UserModel.findById(customer.id));
      const freshBooking = await BookingModel.findById(booking.id);
      return {
        idempotentReplay: true,
        alreadyPaid: true,
        booking: freshBooking || booking,
        transaction: txnRes.transaction,
        walletBalance: freshCustomer?.walletBalance ?? txnRes.transaction.newBalance
      };
    }

    // 8. Mark booking as Paid
    const updatedBooking = await BookingModel.updatePaymentStatus(booking.id, {
      paymentStatus: 'Paid',
      paymentTransactionId: txnRes.transaction.transactionId,
      paidAt: new Date(txnRes.transaction.paidAt)
    });

    // If booking was already Completed before payment, settle provider earning now
    if (updatedBooking?.status === 'Completed') {
      await settleProviderEarningIfEligible(updatedBooking);
    }

    await Promise.all([
      createPersistentNotification({
        userId: customer.id,
        type: 'wallet_payment',
        title: `Payment Confirmed (${booking.trackingId})`,
        message: `Rs. ${amount.toLocaleString()} deducted from your Sahulat Wallet (Receipt ${txnRes.transaction.receiptNumber}). Remaining balance: Rs. ${debit.newBalance.toLocaleString()}.`,
        bookingId: booking.id,
        trackingId: booking.trackingId
      }),
      createPersistentNotification({
        userId: booking.providerId,
        type: 'wallet_payment',
        title: `Booking Paid (${booking.trackingId})`,
        message: `${booking.customerName} paid Rs. ${amount.toLocaleString()} via Sahulat Wallet for ${booking.serviceTitle}. Payout releases automatically upon completion.`,
        bookingId: booking.id,
        trackingId: booking.trackingId
      })
    ]);

    return {
      idempotentReplay: false,
      alreadyPaid: false,
      booking: updatedBooking,
      transaction: txnRes.transaction,
      walletBalance: debit.newBalance
    };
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
      previousStatus: booking.status,
      nextStatus: 'Accepted',
      changedBy: provider.id,
      changedByRole: 'Provider',
      note: 'Provider accepted the booking request.'
    });

    await BookingReceiptModel.createOrGetForBooking(updated);

    await createPersistentNotification({
      userId: updated.customerId,
      type: 'booking_accepted',
      title: `Booking Accepted (${updated.trackingId})`,
      message: `${updated.providerBusinessName || updated.providerName} accepted your ${updated.serviceTitle} booking.`,
      bookingId: updated.id,
      trackingId: updated.trackingId
    });

    emitBookingStatusUpdated(updated, {
      previousStatus: booking.status,
      changedByRole: 'Provider',
      note: 'Provider accepted the booking request.'
    });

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
      previousStatus: booking.status,
      nextStatus: 'Rejected',
      changedBy: provider.id,
      changedByRole: 'Provider',
      note: cleanReason,
      extraFields: { rejectionReason: cleanReason }
    });

    const refundTxn = await refundCustomerIfPaid(updated, `Declined by provider: ${cleanReason}`);
    const finalBooking = refundTxn
      ? (await BookingModel.findById(updated.id)) || updated
      : updated;

    await createPersistentNotification({
      userId: finalBooking.customerId,
      type: 'booking_rejected',
      title: `Booking Declined (${finalBooking.trackingId})`,
      message: `${finalBooking.providerBusinessName || finalBooking.providerName} could not accept ${finalBooking.trackingId}: ${cleanReason}${
        refundTxn ? ` (Rs. ${refundTxn.amount.toLocaleString()} refunded to wallet)` : ''
      }`,
      bookingId: finalBooking.id,
      trackingId: finalBooking.trackingId
    });

    emitBookingStatusUpdated(finalBooking, {
      previousStatus: booking.status,
      changedByRole: 'Provider',
      note: cleanReason
    });

    return finalBooking;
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
      previousStatus: booking.status,
      nextStatus: status,
      changedBy: provider.id,
      changedByRole: 'Provider',
      note: String(note || '').trim() || `Status updated to ${status}.`
    });

    if (status === 'Completed') {
      await settleProviderEarningIfEligible(updated);
    }

    await createPersistentNotification({
      userId: updated.customerId,
      type: 'booking_status_updated',
      title: `Booking ${status} (${updated.trackingId})`,
      message:
        status === 'Completed' && updated.paymentStatus !== 'Paid'
          ? `Your ${updated.serviceTitle} booking is Completed. Please settle Rs. ${Number(updated.estimatedPrice || 0).toLocaleString()} from your Sahulat Wallet.`
          : `Your ${updated.serviceTitle} booking is now "${status}".`,
      bookingId: updated.id,
      trackingId: updated.trackingId
    });

    if (status === 'Completed') {
      await notifyAdmins({
        type: 'booking_completed',
        title: `Booking Completed (${updated.trackingId})`,
        message: `${updated.serviceTitle} was marked Completed (${updated.paymentStatus === 'Paid' ? 'Paid via Wallet' : 'Awaiting Wallet Payment'}).`,
        bookingId: updated.id,
        trackingId: updated.trackingId
      });
    }

    emitBookingStatusUpdated(updated, {
      previousStatus: booking.status,
      changedByRole: 'Provider',
      note: String(note || '').trim() || `Status updated to ${status}.`
    });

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
      previousStatus: booking.status,
      nextStatus: status,
      changedBy: admin.id,
      changedByRole: 'Admin',
      note: cleanNote
    });

    if (status === 'Completed') {
      await settleProviderEarningIfEligible(updated);
    }

    await Promise.all([
      createPersistentNotification({
        userId: updated.customerId,
        type: 'booking_status_updated',
        title: `Booking ${status} (${updated.trackingId})`,
        message: `Admin updated your ${updated.serviceTitle} booking status to "${status}".`,
        bookingId: updated.id,
        trackingId: updated.trackingId
      }),
      createPersistentNotification({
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

    emitBookingStatusUpdated(updated, {
      previousStatus: booking.status,
      changedByRole: 'Admin',
      note: cleanNote
    });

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
      previousStatus: booking.status,
      nextStatus: 'Cancelled',
      changedBy: user.id,
      changedByRole: user.role,
      note: cleanReason,
      extraFields: { cancellationReason: cleanReason }
    });

    const refundTxn = await refundCustomerIfPaid(updated, cleanReason);
    const finalBooking = refundTxn
      ? (await BookingModel.findById(updated.id)) || updated
      : updated;

    if (isAdmin) {
      await Promise.all([
        createPersistentNotification({
          userId: finalBooking.customerId,
          type: 'booking_cancelled',
          title: `Booking Cancelled (${finalBooking.trackingId})`,
          message: `${finalBooking.trackingId} was cancelled by Sahulat Admin: ${cleanReason}`,
          bookingId: finalBooking.id,
          trackingId: finalBooking.trackingId
        }),
        createPersistentNotification({
          userId: finalBooking.providerId,
          type: 'booking_cancelled',
          title: `Booking Cancelled (${finalBooking.trackingId})`,
          message: `${finalBooking.trackingId} was cancelled by Sahulat Admin: ${cleanReason}`,
          bookingId: finalBooking.id,
          trackingId: finalBooking.trackingId
        })
      ]);
      await ActivityLogModel.record({
        actorId: user.id,
        actorName: user.name,
        actorRole: 'Admin',
        action: 'booking_cancelled',
        targetType: 'Booking',
        targetId: finalBooking.id,
        targetLabel: finalBooking.trackingId,
        details: `Cancelled ${finalBooking.trackingId}: ${cleanReason}`
      });
    } else {
      const recipientId = isCustomer ? finalBooking.providerId : finalBooking.customerId;
      await createPersistentNotification({
        userId: recipientId,
        type: 'booking_cancelled',
        title: `Booking Cancelled (${finalBooking.trackingId})`,
        message: `${finalBooking.trackingId} was cancelled by ${user.name} (${user.role}): ${cleanReason}`,
        bookingId: finalBooking.id,
        trackingId: finalBooking.trackingId
      });
      await notifyAdmins({
        type: 'booking_cancelled',
        title: `Booking Cancelled (${finalBooking.trackingId})`,
        message: `${finalBooking.trackingId} was cancelled by ${user.name} (${user.role}).`,
        bookingId: finalBooking.id,
        trackingId: finalBooking.trackingId
      });
    }

    emitBookingStatusUpdated(finalBooking, {
      previousStatus: booking.status,
      changedByRole: user.role,
      note: cleanReason
    });

    return finalBooking;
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

  async getMyWallet({ user, search = '', status = '', type = '', page = 1, limit = 25 }) {
    const freshUserRaw = await UserModel.findById(user.id);
    const freshUser = sanitizeUser(freshUserRaw);
    const ledger = await WalletTransactionModel.findByUser({
      userId: user.id,
      role: user.role,
      search,
      status,
      type,
      page,
      limit
    });
    return {
      walletBalance: freshUser?.walletBalance ?? 0,
      role: user.role,
      ...ledger
    };
  },

  async topUpCustomerWallet({ user, amount, idempotencyKey }) {
    if (!user || user.role !== 'Customer') {
      throw createHttpError(403, 'Only Customers can top up their Sahulat Wallet.');
    }
    const numericAmount = Math.round(Number(amount));
    if (!Number.isFinite(numericAmount) || numericAmount < 100 || numericAmount > 50000) {
      throw createHttpError(
        400,
        'Please enter a top-up amount between Rs. 100 and Rs. 50,000.'
      );
    }

    const cleanKey =
      String(idempotencyKey || '').trim() || `topup:${user.id}:${crypto.randomUUID()}`;

    const existing = await WalletTransactionModel.findByIdempotencyKey(cleanKey);
    if (existing) {
      if (existing.customerId !== user.id) {
        throw createHttpError(409, 'Idempotency key conflict.');
      }
      const freshUser = sanitizeUser(await UserModel.findById(user.id));
      return {
        idempotentReplay: true,
        walletBalance: freshUser?.walletBalance ?? existing.newBalance,
        transaction: existing,
        user: freshUser
      };
    }

    const credit = await UserModel.creditWalletAtomic(user.id, numericAmount);
    if (!credit.ok) {
      throw createHttpError(404, 'Customer account not found.');
    }

    const entryRes = await WalletTransactionModel.createEntry({
      idempotencyKey: cleanKey,
      transactionType: 'CREDIT',
      customerId: user.id,
      customerName: user.name,
      serviceTitle: 'Sahulat Wallet Top-Up',
      amount: numericAmount,
      previousBalance: credit.previousBalance,
      newBalance: credit.newBalance,
      isDemoCredit: true,
      paymentMethod: 'Sahulat Wallet Credit',
      paymentStatus: 'Completed',
      notes: 'Wallet balance top-up for instant service booking payments.'
    });

    if (!entryRes.created) {
      await UserModel.debitWalletAtomic(user.id, numericAmount);
      const freshUser = sanitizeUser(await UserModel.findById(user.id));
      return {
        idempotentReplay: true,
        walletBalance: freshUser?.walletBalance ?? entryRes.transaction.newBalance,
        transaction: entryRes.transaction,
        user: freshUser
      };
    }

    return {
      idempotentReplay: false,
      walletBalance: credit.newBalance,
      transaction: entryRes.transaction,
      user: sanitizeUser(credit.user)
    };
  },

  async updateProviderAvailability({ provider, payload }) {
    if (!provider || provider.role !== 'Provider') {
      throw createHttpError(403, 'Only Providers can update availability settings.');
    }

    const updates = {};
    if (payload?.isAvailable !== undefined) {
      updates.isAvailable = Boolean(payload.isAvailable);
    }
    if (payload?.workingHours !== undefined) {
      updates.workingHours = String(payload.workingHours).trim() || '09:00 AM - 08:00 PM';
    }
    if (Array.isArray(payload?.days || payload?.availabilityDays)) {
      const validDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const rawDays = payload.days || payload.availabilityDays;
      updates.availabilityDays = [...new Set(rawDays.map(String).filter((d) => validDays.includes(d)))];
    }
    if (Array.isArray(payload?.slots || payload?.availabilitySlots)) {
      const rawSlots = payload.slots || payload.availabilitySlots;
      const cleaned = [
        ...new Set(
          rawSlots
            .map((s) => String(s || '').trim())
            .filter((s) => STANDARD_AVAILABILITY_SLOTS.includes(s))
        )
      ];
      if (cleaned.length === 0) {
        throw createHttpError(400, 'Please keep at least one active arrival window.');
      }
      updates.availabilitySlots = cleaned;
    }

    const updated = await UserModel.updateById(provider.id, updates);
    return sanitizeUser(updated);
  },

  async createReview({ customer, bookingId, rating, comment = '' }) {
    if (!customer || customer.role !== 'Customer') {
      throw createHttpError(403, 'Only Customers can review completed bookings.');
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      throw createHttpError(400, 'Please select a star rating between 1 and 5.');
    }

    const cleanComment = String(comment || '').trim();
    if (cleanComment.length > 500) {
      throw createHttpError(400, 'Review comment cannot exceed 500 characters.');
    }

    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    if (booking.customerId !== customer.id) {
      throw createHttpError(403, 'Access denied. You can only review your own bookings.');
    }
    if (booking.status !== 'Completed') {
      throw createHttpError(400, 'You can submit a review only after the booking is Completed.');
    }

    const existing = await ReviewModel.findByBookingId(booking.id);
    if (existing) {
      throw createHttpError(409, 'You have already submitted a review for this booking.');
    }

    const review = await ReviewModel.create({
      bookingId: booking.id,
      trackingId: booking.trackingId,
      customerId: customer.id,
      customerName: customer.name,
      customerAvatarUrl: customer.avatarUrl || '',
      providerId: booking.providerId,
      serviceTitle: booking.serviceTitle,
      rating: numericRating,
      comment: cleanComment
    });

    const stats = await ReviewModel.calculateProviderStats(booking.providerId);
    await UserModel.updateById(booking.providerId, {
      averageRating: stats.averageRating,
      totalReviews: stats.totalReviews
    });

    await createPersistentNotification({
      userId: booking.providerId,
      type: 'review_received',
      title: `New ${numericRating}-Star Review (${booking.trackingId})`,
      message: `${customer.name} rated your ${booking.serviceTitle} job ${numericRating}/5.${cleanComment ? ` "${cleanComment}"` : ''}`,
      bookingId: booking.id,
      trackingId: booking.trackingId
    });

    return {
      review,
      stats
    };
  },

  async listMyReviews(customer) {
    if (!customer || customer.role !== 'Customer') {
      throw createHttpError(403, 'Access denied.');
    }
    return ReviewModel.findByCustomerId(customer.id);
  },

  async listProviderReviews(providerId) {
    const raw = await UserModel.findById(providerId);
    const provider = sanitizeUser(raw);
    if (!provider || provider.role !== 'Provider') {
      throw createHttpError(404, 'Provider not found.');
    }
    const reviews = await ReviewModel.findByProviderId(provider.id, { limit: 50 });
    return {
      averageRating: Number(provider.averageRating) || 0,
      totalReviews: Number(provider.totalReviews) || reviews.length,
      reviews
    };
  }
};
