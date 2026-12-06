import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getBookingReceiptsCollection,
  schedulePersist
} from '../config/db.js';

export const RECEIPT_STATUSES = ['Active', 'Revoked'];

const bookingReceiptSchema = new mongoose.Schema(
  {
    bookingId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    trackingId: {
      type: String,
      required: true,
      index: true
    },
    receiptNumber: {
      type: String,
      required: true,
      unique: true
    },
    publicToken: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    status: {
      type: String,
      enum: RECEIPT_STATUSES,
      default: 'Active',
      index: true
    },
    generatedAt: {
      type: Date,
      default: Date.now
    },
    regeneratedCount: {
      type: Number,
      default: 0
    },
    revokedAt: {
      type: Date,
      default: null
    },
    revokedBy: {
      type: String,
      default: null
    },
    revokedReason: {
      type: String,
      default: '',
      trim: true
    }
  },
  { timestamps: true, versionKey: false }
);

export const BookingReceipt =
  mongoose.models.BookingReceipt ||
  mongoose.model('BookingReceipt', bookingReceiptSchema);

function generateOpaqueToken() {
  return crypto.randomBytes(24).toString('base64url');
}

function buildReceiptNumber(trackingId) {
  return `QR-${String(trackingId || '').trim().toUpperCase()}`;
}

function normalizeReceiptRecord(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = plain.id || (plain._id ? String(plain._id) : '');
  return {
    ...plain,
    id,
    generatedAt:
      plain.generatedAt instanceof Date
        ? plain.generatedAt.toISOString()
        : plain.generatedAt,
    revokedAt:
      plain.revokedAt instanceof Date
        ? plain.revokedAt.toISOString()
        : plain.revokedAt || null,
    createdAt:
      plain.createdAt instanceof Date
        ? plain.createdAt.toISOString()
        : plain.createdAt,
    updatedAt:
      plain.updatedAt instanceof Date
        ? plain.updatedAt.toISOString()
        : plain.updatedAt
  };
}

export const BookingReceiptModel = {
  /**
   * Idempotently create or fetch the 1:1 QR receipt for a booking.
   * Never generates duplicate receipts for the same bookingId.
   */
  async createOrGetForBooking(booking) {
    await connectDB();
    if (!booking?.id || !booking?.trackingId) return null;

    if (isMongoConnected()) {
      const existing = await BookingReceipt.findOne({ bookingId: booking.id });
      if (existing) {
        return { created: false, receipt: normalizeReceiptRecord(existing) };
      }
      const receiptNumber = buildReceiptNumber(booking.trackingId);
      const publicToken = generateOpaqueToken();
      try {
        const doc = await BookingReceipt.create({
          bookingId: booking.id,
          trackingId: booking.trackingId,
          receiptNumber,
          publicToken,
          status: 'Active',
          generatedAt: new Date(),
          regeneratedCount: 0
        });
        return { created: true, receipt: normalizeReceiptRecord(doc) };
      } catch (err) {
        if (err.code === 11000) {
          const dup = await BookingReceipt.findOne({ bookingId: booking.id });
          if (dup) {
            return { created: false, receipt: normalizeReceiptRecord(dup) };
          }
        }
        throw err;
      }
    }

    const list = getBookingReceiptsCollection();
    const existing = list.find((r) => r.bookingId === booking.id);
    if (existing) {
      return { created: false, receipt: normalizeReceiptRecord(existing) };
    }

    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      bookingId: booking.id,
      trackingId: booking.trackingId,
      receiptNumber: buildReceiptNumber(booking.trackingId),
      publicToken: generateOpaqueToken(),
      status: 'Active',
      generatedAt: now,
      regeneratedCount: 0,
      revokedAt: null,
      revokedBy: null,
      revokedReason: '',
      createdAt: now,
      updatedAt: now
    };
    list.push(record);
    await schedulePersist();
    return { created: true, receipt: normalizeReceiptRecord(record) };
  },

  async findByBookingId(bookingId) {
    await connectDB();
    if (!bookingId) return null;

    if (isMongoConnected()) {
      const doc = await BookingReceipt.findOne({ bookingId });
      return normalizeReceiptRecord(doc);
    }

    const match = getBookingReceiptsCollection().find((r) => r.bookingId === bookingId);
    return normalizeReceiptRecord(match);
  },

  async findByBookingIds(bookingIds = []) {
    await connectDB();
    if (!Array.isArray(bookingIds) || bookingIds.length === 0) return [];

    if (isMongoConnected()) {
      const docs = await BookingReceipt.find({ bookingId: { $in: bookingIds } });
      return docs.map((d) => normalizeReceiptRecord(d));
    }

    const set = new Set(bookingIds);
    return getBookingReceiptsCollection()
      .filter((r) => set.has(r.bookingId))
      .map((r) => normalizeReceiptRecord(r));
  },

  async findByPublicToken(publicToken) {
    await connectDB();
    const cleanToken = String(publicToken || '').trim();
    if (!cleanToken) return null;

    if (isMongoConnected()) {
      const doc = await BookingReceipt.findOne({ publicToken: cleanToken });
      return normalizeReceiptRecord(doc);
    }

    const match = getBookingReceiptsCollection().find(
      (r) => r.publicToken === cleanToken
    );
    return normalizeReceiptRecord(match);
  },

  async findAll({ search = '', status = '', page = 1, limit = 20 } = {}) {
    await connectDB();
    const searchLower = String(search || '').trim().toLowerCase();
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));

    if (isMongoConnected()) {
      const query = {};
      if (status && RECEIPT_STATUSES.includes(status)) {
        query.status = status;
      }
      if (searchLower) {
        const escaped = searchLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { trackingId: { $regex: escaped, $options: 'i' } },
          { receiptNumber: { $regex: escaped, $options: 'i' } }
        ];
      }
      const [docs, total] = await Promise.all([
        BookingReceipt.find(query)
          .sort({ generatedAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit),
        BookingReceipt.countDocuments(query)
      ]);
      return {
        receipts: docs.map((d) => normalizeReceiptRecord(d)),
        total,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(total / safeLimit))
      };
    }

    const filtered = getBookingReceiptsCollection()
      .filter((r) => {
        if (status && RECEIPT_STATUSES.includes(status) && r.status !== status) {
          return false;
        }
        if (searchLower) {
          const hay = `${r.trackingId} ${r.receiptNumber}`.toLowerCase();
          if (!hay.includes(searchLower)) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt));

    const offset = (safePage - 1) * safeLimit;
    return {
      receipts: filtered.slice(offset, offset + safeLimit).map((r) => normalizeReceiptRecord(r)),
      total: filtered.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(filtered.length / safeLimit))
    };
  },

  async regenerateToken({ bookingId }) {
    await connectDB();
    const freshToken = generateOpaqueToken();
    const now = new Date();

    if (isMongoConnected()) {
      const doc = await BookingReceipt.findOneAndUpdate(
        { bookingId },
        {
          $set: {
            publicToken: freshToken,
            status: 'Active',
            generatedAt: now,
            revokedAt: null,
            revokedBy: null,
            revokedReason: ''
          },
          $inc: { regeneratedCount: 1 }
        },
        { new: true }
      );
      return normalizeReceiptRecord(doc);
    }

    const list = getBookingReceiptsCollection();
    const idx = list.findIndex((r) => r.bookingId === bookingId);
    if (idx === -1) return null;
    const nowIso = now.toISOString();
    list[idx] = {
      ...list[idx],
      publicToken: freshToken,
      status: 'Active',
      generatedAt: nowIso,
      regeneratedCount: (Number(list[idx].regeneratedCount) || 0) + 1,
      revokedAt: null,
      revokedBy: null,
      revokedReason: '',
      updatedAt: nowIso
    };
    await schedulePersist();
    return normalizeReceiptRecord(list[idx]);
  },

  async revokeByBookingId({ bookingId, adminId, reason = '' }) {
    await connectDB();
    const now = new Date();
    const cleanReason = String(reason || '').trim() || 'Revoked by Admin';

    if (isMongoConnected()) {
      const doc = await BookingReceipt.findOneAndUpdate(
        { bookingId },
        {
          $set: {
            status: 'Revoked',
            revokedAt: now,
            revokedBy: adminId || null,
            revokedReason: cleanReason
          }
        },
        { new: true }
      );
      return normalizeReceiptRecord(doc);
    }

    const list = getBookingReceiptsCollection();
    const idx = list.findIndex((r) => r.bookingId === bookingId);
    if (idx === -1) return null;
    const nowIso = now.toISOString();
    list[idx] = {
      ...list[idx],
      status: 'Revoked',
      revokedAt: nowIso,
      revokedBy: adminId || null,
      revokedReason: cleanReason,
      updatedAt: nowIso
    };
    await schedulePersist();
    return normalizeReceiptRecord(list[idx]);
  }
};
