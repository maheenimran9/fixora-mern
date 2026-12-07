import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getBookingsCollection,
  getCountersMap,
  schedulePersist
} from '../config/db.js';

export const BOOKING_STATUSES = [
  'Requested',
  'Accepted',
  'On the way',
  'In Progress',
  'Completed',
  'Rejected',
  'Cancelled'
];

export const BOOKING_PAYMENT_STATUSES = ['Unpaid', 'Paid', 'Refunded'];

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 }
  },
  { versionKey: false }
);

const Counter =
  mongoose.models.Counter || mongoose.model('Counter', counterSchema);

const statusHistorySubSchema = new mongoose.Schema(
  {
    previousStatus: { type: String, default: null },
    status: { type: String, enum: BOOKING_STATUSES, required: true },
    changedBy: { type: String, required: true },
    changedByRole: { type: String, required: true },
    note: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now }
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    idempotencyKey: {
      type: String,
      default: undefined,
      unique: true,
      sparse: true,
      index: true
    },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, trim: true },
    customerPhone: { type: String, default: '', trim: true },
    providerId: { type: String, required: true, index: true },
    providerName: { type: String, required: true, trim: true },
    providerBusinessName: { type: String, default: '', trim: true },
    providerPhone: { type: String, default: '', trim: true },
    serviceId: { type: String, default: '', trim: true },
    serviceCategory: { type: String, required: true, trim: true },
    serviceTitle: { type: String, required: true, trim: true },
    visitType: {
      type: String,
      enum: ['single', 'biweekly', 'monthly'],
      default: 'single'
    },
    description: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    area: { type: String, default: '', trim: true },
    address: { type: String, required: true, trim: true },
    scheduledDate: { type: String, required: true, trim: true },
    scheduledTime: { type: String, required: true, trim: true },
    estimatedPrice: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: BOOKING_PAYMENT_STATUSES,
      default: 'Unpaid',
      index: true
    },
    paymentTransactionId: { type: String, default: '' },
    paidAt: { type: Date, default: null },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'Requested',
      index: true
    },
    statusHistory: {
      type: [statusHistorySubSchema],
      default: []
    },
    rejectionReason: { type: String, default: '', trim: true },
    cancellationReason: { type: String, default: '', trim: true }
  },
  { timestamps: true, versionKey: false }
);

export const Booking =
  mongoose.models.Booking || mongoose.model('Booking', bookingSchema);

function normalizeBookingRecord(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = plain.id || (plain._id ? String(plain._id) : '');
  return {
    ...plain,
    id,
    paymentStatus: plain.paymentStatus || 'Unpaid',
    paymentTransactionId: plain.paymentTransactionId || '',
    paidAt:
      plain.paidAt instanceof Date
        ? plain.paidAt.toISOString()
        : plain.paidAt || null,
    createdAt:
      plain.createdAt instanceof Date
        ? plain.createdAt.toISOString()
        : plain.createdAt,
    updatedAt:
      plain.updatedAt instanceof Date
        ? plain.updatedAt.toISOString()
        : plain.updatedAt,
    statusHistory: (plain.statusHistory || []).map((entry) => ({
      previousStatus: entry.previousStatus ?? null,
      status: entry.status,
      changedBy: entry.changedBy,
      changedByRole: entry.changedByRole,
      note: entry.note || '',
      timestamp:
        entry.timestamp instanceof Date
          ? entry.timestamp.toISOString()
          : entry.timestamp
    }))
  };
}

async function generateNextTrackingId() {
  await connectDB();
  const year = new Date().getFullYear();
  const counterKey = `booking_${year}`;

  if (isMongoConnected()) {
    const counter = await Counter.findByIdAndUpdate(
      counterKey,
      { $inc: { seq: 1 } },
      { upsert: true, new: true }
    );
    const num = String(counter.seq).padStart(4, '0');
    return `SH-${year}-${num}`;
  }

  const counters = getCountersMap();
  const nextSeq = (Number(counters[counterKey]) || 0) + 1;
  counters[counterKey] = nextSeq;
  await schedulePersist();
  return `SH-${year}-${String(nextSeq).padStart(4, '0')}`;
}

export const BookingModel = {
  async findByIdempotencyKey(customerId, idempotencyKey) {
    await connectDB();
    const cleanKey = String(idempotencyKey || '').trim();
    if (!cleanKey) return null;

    if (isMongoConnected()) {
      const doc = await Booking.findOne({ customerId, idempotencyKey: cleanKey });
      return normalizeBookingRecord(doc);
    }

    const match = getBookingsCollection().find(
      (b) => b.customerId === customerId && b.idempotencyKey === cleanKey
    );
    return normalizeBookingRecord(match);
  },

  async create(data) {
    await connectDB();
    const cleanIdemKey = String(data.idempotencyKey || '').trim() || undefined;

    if (cleanIdemKey) {
      const existing = await this.findByIdempotencyKey(data.customerId, cleanIdemKey);
      if (existing) {
        return { ...existing, _idempotentReplay: true };
      }
    }

    const trackingId = await generateNextTrackingId();
    const initialHistory = [
      {
        previousStatus: null,
        status: 'Requested',
        changedBy: data.customerId,
        changedByRole: 'Customer',
        note: 'Booking created and assigned to verified provider.',
        timestamp: new Date()
      }
    ];

    if (isMongoConnected()) {
      try {
        const doc = await Booking.create({
          ...data,
          idempotencyKey: cleanIdemKey,
          trackingId,
          paymentStatus: data.paymentStatus || 'Unpaid',
          paymentTransactionId: data.paymentTransactionId || '',
          paidAt: data.paidAt || null,
          status: 'Requested',
          statusHistory: initialHistory
        });
        return normalizeBookingRecord(doc);
      } catch (err) {
        if (err.code === 11000 && cleanIdemKey) {
          const dup = await this.findByIdempotencyKey(data.customerId, cleanIdemKey);
          if (dup) return { ...dup, _idempotentReplay: true };
        }
        throw err;
      }
    }

    const now = new Date().toISOString();
    const booking = {
      id: crypto.randomUUID(),
      ...data,
      ...(cleanIdemKey ? { idempotencyKey: cleanIdemKey } : {}),
      trackingId,
      paymentStatus: data.paymentStatus || 'Unpaid',
      paymentTransactionId: data.paymentTransactionId || '',
      paidAt: data.paidAt || null,
      status: 'Requested',
      rejectionReason: '',
      cancellationReason: '',
      statusHistory: initialHistory.map((h) => ({
        ...h,
        timestamp: now
      })),
      createdAt: now,
      updatedAt: now
    };
    const bookings = getBookingsCollection();
    bookings.push(booking);
    await schedulePersist();
    return normalizeBookingRecord(booking);
  },

  async findById(idOrTrackingId) {
    await connectDB();
    const raw = String(idOrTrackingId || '').trim();
    if (!raw) return null;

    if (isMongoConnected()) {
      if (mongoose.Types.ObjectId.isValid(raw)) {
        const byId = await Booking.findById(raw);
        if (byId) return normalizeBookingRecord(byId);
      }
      const byTracking = await Booking.findOne({ trackingId: raw.toUpperCase() });
      return normalizeBookingRecord(byTracking);
    }

    const bookings = getBookingsCollection();
    const match = bookings.find(
      (b) => b.id === raw || b.trackingId.toUpperCase() === raw.toUpperCase()
    );
    return normalizeBookingRecord(match);
  },

  async findByCustomerId(customerId) {
    await connectDB();
    if (isMongoConnected()) {
      const docs = await Booking.find({ customerId }).sort({ createdAt: -1 });
      return docs.map((d) => normalizeBookingRecord(d));
    }

    return getBookingsCollection()
      .filter((b) => b.customerId === customerId)
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((b) => normalizeBookingRecord(b));
  },

  async findByProviderId(providerId) {
    await connectDB();
    if (isMongoConnected()) {
      const docs = await Booking.find({ providerId }).sort({ createdAt: -1 });
      return docs.map((d) => normalizeBookingRecord(d));
    }

    return getBookingsCollection()
      .filter((b) => b.providerId === providerId)
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((b) => normalizeBookingRecord(b));
  },

  async findAll() {
    await connectDB();
    if (isMongoConnected()) {
      const docs = await Booking.find({}).sort({ createdAt: -1 });
      return docs.map((d) => normalizeBookingRecord(d));
    }

    return getBookingsCollection()
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((b) => normalizeBookingRecord(b));
  },

  async updatePaymentStatus(bookingId, { paymentStatus, paymentTransactionId, paidAt }) {
    await connectDB();
    if (!BOOKING_PAYMENT_STATUSES.includes(paymentStatus)) return null;

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(bookingId)) return null;
      const doc = await Booking.findByIdAndUpdate(
        bookingId,
        {
          $set: {
            paymentStatus,
            ...(paymentTransactionId !== undefined ? { paymentTransactionId } : {}),
            ...(paidAt !== undefined ? { paidAt } : {})
          }
        },
        { new: true }
      );
      return normalizeBookingRecord(doc);
    }

    const bookings = getBookingsCollection();
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) return null;
    bookings[idx] = {
      ...bookings[idx],
      paymentStatus,
      ...(paymentTransactionId !== undefined ? { paymentTransactionId } : {}),
      ...(paidAt !== undefined ? { paidAt } : {}),
      updatedAt: new Date().toISOString()
    };
    await schedulePersist();
    return normalizeBookingRecord(bookings[idx]);
  },

  async appendStatusTransition(
    bookingId,
    { previousStatus = null, nextStatus, changedBy, changedByRole, note = '', extraFields = {} }
  ) {
    await connectDB();

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(bookingId)) return null;
      const current = await Booking.findById(bookingId);
      if (!current) return null;
      const historyEntry = {
        previousStatus: previousStatus ?? current.status,
        status: nextStatus,
        changedBy,
        changedByRole,
        note,
        timestamp: new Date()
      };
      const doc = await Booking.findByIdAndUpdate(
        bookingId,
        {
          $set: {
            status: nextStatus,
            ...extraFields
          },
          $push: {
            statusHistory: historyEntry
          }
        },
        { new: true }
      );
      return normalizeBookingRecord(doc);
    }

    const bookings = getBookingsCollection();
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) return null;

    const now = new Date().toISOString();
    const existing = bookings[idx];
    const historyEntry = {
      previousStatus: previousStatus ?? existing.status,
      status: nextStatus,
      changedBy,
      changedByRole,
      note,
      timestamp: now
    };
    const updated = {
      ...existing,
      ...extraFields,
      status: nextStatus,
      updatedAt: now,
      statusHistory: [...(existing.statusHistory || []), historyEntry]
    };
    bookings[idx] = updated;
    await schedulePersist();
    return normalizeBookingRecord(updated);
  }
};
