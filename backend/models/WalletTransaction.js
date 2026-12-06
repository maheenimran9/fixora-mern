import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getTransactionsCollection,
  getCountersMap,
  schedulePersist
} from '../config/db.js';

export const PAYMENT_STATUSES = ['Pending', 'Completed', 'Refunded', 'Voided'];

const txnCounterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 }
  },
  { versionKey: false }
);

const TxnCounter =
  mongoose.models.TxnCounter || mongoose.model('TxnCounter', txnCounterSchema);

const walletTransactionSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true, index: true },
    receiptNumber: { type: String, required: true, unique: true },
    bookingId: { type: String, required: true, unique: true, index: true },
    trackingId: { type: String, required: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    providerId: { type: String, required: true, index: true },
    providerName: { type: String, required: true, trim: true },
    serviceTitle: { type: String, default: '', trim: true },
    amount: { type: Number, required: true, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    providerEarning: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, default: 'Simulated Wallet' },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'Completed',
      index: true
    },
    notes: { type: String, default: '', trim: true },
    paidAt: { type: Date, default: Date.now }
  },
  { timestamps: true, versionKey: false }
);

export const WalletTransaction =
  mongoose.models.WalletTransaction ||
  mongoose.model('WalletTransaction', walletTransactionSchema);

function normalizeTxn(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = plain.id || (plain._id ? String(plain._id) : '');
  return {
    ...plain,
    id,
    paidAt: plain.paidAt instanceof Date ? plain.paidAt.toISOString() : plain.paidAt,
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

async function nextTransactionCodes() {
  await connectDB();
  const year = new Date().getFullYear();
  const key = `txn_${year}`;

  if (isMongoConnected()) {
    const counter = await TxnCounter.findByIdAndUpdate(
      key,
      { $inc: { seq: 1 } },
      { upsert: true, new: true }
    );
    const num = String(counter.seq).padStart(4, '0');
    return {
      transactionId: `TXN-${year}-${num}`,
      receiptNumber: `RCP-${year}-${num}`
    };
  }

  const counters = getCountersMap();
  const seq = (Number(counters[key]) || 0) + 1;
  counters[key] = seq;
  await schedulePersist();
  const num = String(seq).padStart(4, '0');
  return {
    transactionId: `TXN-${year}-${num}`,
    receiptNumber: `RCP-${year}-${num}`
  };
}

export const WalletTransactionModel = {
  /**
   * Idempotently record simulated wallet settlement for a booking (prevents double counting).
   */
  async recordForCompletedBooking(booking) {
    await connectDB();
    if (!booking?.id) return null;

    if (isMongoConnected()) {
      const existing = await WalletTransaction.findOne({ bookingId: booking.id });
      if (existing) {
        return { created: false, transaction: normalizeTxn(existing) };
      }
      const { transactionId, receiptNumber } = await nextTransactionCodes();
      const amount = Math.max(0, Number(booking.estimatedPrice) || 0);
      const platformFee = Math.round(amount * 0.1);
      const providerEarning = Math.max(0, amount - platformFee);

      try {
        const doc = await WalletTransaction.create({
          transactionId,
          receiptNumber,
          bookingId: booking.id,
          trackingId: booking.trackingId,
          customerId: booking.customerId,
          customerName: booking.customerName,
          providerId: booking.providerId,
          providerName: booking.providerBusinessName || booking.providerName,
          serviceTitle: booking.serviceTitle,
          amount,
          platformFee,
          providerEarning,
          paymentMethod: 'Simulated Wallet',
          paymentStatus: 'Completed',
          notes: `Simulated wallet settlement for booking ${booking.trackingId}`,
          paidAt: new Date()
        });
        return { created: true, transaction: normalizeTxn(doc) };
      } catch (err) {
        if (err.code === 11000) {
          const dup = await WalletTransaction.findOne({ bookingId: booking.id });
          return { created: false, transaction: normalizeTxn(dup) };
        }
        throw err;
      }
    }

    const list = getTransactionsCollection();
    const existing = list.find((t) => t.bookingId === booking.id);
    if (existing) {
      return { created: false, transaction: normalizeTxn(existing) };
    }

    const { transactionId, receiptNumber } = await nextTransactionCodes();
    const amount = Math.max(0, Number(booking.estimatedPrice) || 0);
    const platformFee = Math.round(amount * 0.1);
    const providerEarning = Math.max(0, amount - platformFee);
    const now = new Date().toISOString();

    const record = {
      id: crypto.randomUUID(),
      transactionId,
      receiptNumber,
      bookingId: booking.id,
      trackingId: booking.trackingId,
      customerId: booking.customerId,
      customerName: booking.customerName,
      providerId: booking.providerId,
      providerName: booking.providerBusinessName || booking.providerName,
      serviceTitle: booking.serviceTitle,
      amount,
      platformFee,
      providerEarning,
      paymentMethod: 'Simulated Wallet',
      paymentStatus: 'Completed',
      notes: `Simulated wallet settlement for booking ${booking.trackingId}`,
      paidAt: now,
      createdAt: now,
      updatedAt: now
    };
    list.push(record);
    await schedulePersist();
    return { created: true, transaction: normalizeTxn(record) };
  },

  async findByBookingId(bookingId) {
    await connectDB();
    if (!bookingId) return null;
    if (isMongoConnected()) {
      const doc = await WalletTransaction.findOne({ bookingId });
      return normalizeTxn(doc);
    }
    const match = getTransactionsCollection().find((t) => t.bookingId === bookingId);
    return normalizeTxn(match);
  },

  async findAll({ search = '', status = '', startDate = '', endDate = '', page = 1, limit = 20 } = {}) {
    await connectDB();
    const searchLower = String(search || '').trim().toLowerCase();

    if (isMongoConnected()) {
      const query = {};
      if (status && PAYMENT_STATUSES.includes(status)) {
        query.paymentStatus = status;
      }
      if (searchLower) {
        const escaped = searchLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { transactionId: { $regex: escaped, $options: 'i' } },
          { trackingId: { $regex: escaped, $options: 'i' } },
          { customerName: { $regex: escaped, $options: 'i' } },
          { providerName: { $regex: escaped, $options: 'i' } }
        ];
      }
      if (startDate || endDate) {
        query.paidAt = {};
        if (startDate) query.paidAt.$gte = new Date(`${startDate}T00:00:00.000Z`);
        if (endDate) query.paidAt.$lte = new Date(`${endDate}T23:59:59.999Z`);
      }

      const safePage = Math.max(1, Number(page) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
      const [docs, total, agg] = await Promise.all([
        WalletTransaction.find(query)
          .sort({ paidAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit),
        WalletTransaction.countDocuments(query),
        WalletTransaction.aggregate([
          {
            $group: {
              _id: '$paymentStatus',
              totalAmount: { $sum: '$amount' },
              totalPlatformFee: { $sum: '$platformFee' },
              count: { $sum: 1 }
            }
          }
        ])
      ]);

      const completedAgg = agg.find((g) => g._id === 'Completed') || {
        totalAmount: 0,
        totalPlatformFee: 0,
        count: 0
      };
      const refundedAgg = agg.find((g) => g._id === 'Refunded') || {
        totalAmount: 0,
        count: 0
      };

      return {
        transactions: docs.map((d) => normalizeTxn(d)),
        total,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        summary: {
          simulatedRevenue: completedAgg.totalAmount,
          platformFees: completedAgg.totalPlatformFee,
          completedCount: completedAgg.count,
          refundedAmount: refundedAgg.totalAmount,
          refundedCount: refundedAgg.count
        }
      };
    }

    const all = getTransactionsCollection().slice().sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));
    const completed = all.filter((t) => t.paymentStatus === 'Completed');
    const refunded = all.filter((t) => t.paymentStatus === 'Refunded');

    const filtered = all.filter((t) => {
      if (status && PAYMENT_STATUSES.includes(status) && t.paymentStatus !== status) {
        return false;
      }
      if (startDate && new Date(t.paidAt) < new Date(`${startDate}T00:00:00.000Z`)) {
        return false;
      }
      if (endDate && new Date(t.paidAt) > new Date(`${endDate}T23:59:59.999Z`)) {
        return false;
      }
      if (searchLower) {
        const hay = `${t.transactionId} ${t.trackingId} ${t.customerName} ${t.providerName}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const offset = (safePage - 1) * safeLimit;

    return {
      transactions: filtered.slice(offset, offset + safeLimit).map((t) => normalizeTxn(t)),
      total: filtered.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(filtered.length / safeLimit)),
      summary: {
        simulatedRevenue: completed.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
        platformFees: completed.reduce((sum, t) => sum + (Number(t.platformFee) || 0), 0),
        completedCount: completed.length,
        refundedAmount: refunded.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
        refundedCount: refunded.length
      }
    };
  },

  async findByUser({ userId, role, search = '', status = '', page = 1, limit = 25 } = {}) {
    await connectDB();
    const searchLower = String(search || '').trim().toLowerCase();
    const field = role === 'Provider' ? 'providerId' : 'customerId';
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));

    if (isMongoConnected()) {
      const query = { [field]: userId };
      if (status && PAYMENT_STATUSES.includes(status)) {
        query.paymentStatus = status;
      }
      if (searchLower) {
        const escaped = searchLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { transactionId: { $regex: escaped, $options: 'i' } },
          { trackingId: { $regex: escaped, $options: 'i' } },
          { serviceTitle: { $regex: escaped, $options: 'i' } }
        ];
      }
      const [docs, total, allForUser] = await Promise.all([
        WalletTransaction.find(query)
          .sort({ paidAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit),
        WalletTransaction.countDocuments(query),
        WalletTransaction.find({ [field]: userId })
      ]);

      const completed = allForUser.filter((t) => t.paymentStatus === 'Completed');
      return {
        transactions: docs.map((d) => normalizeTxn(d)),
        total,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        summary: {
          completedCount: completed.length,
          grossAmount: completed.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
          platformFees: completed.reduce((sum, t) => sum + (Number(t.platformFee) || 0), 0),
          providerEarnings: completed.reduce((sum, t) => sum + (Number(t.providerEarning) || 0), 0)
        }
      };
    }

    const userTxns = getTransactionsCollection()
      .filter((t) => t[field] === userId)
      .slice()
      .sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));

    const completed = userTxns.filter((t) => t.paymentStatus === 'Completed');
    const filtered = userTxns.filter((t) => {
      if (status && PAYMENT_STATUSES.includes(status) && t.paymentStatus !== status) {
        return false;
      }
      if (searchLower) {
        const hay = `${t.transactionId} ${t.trackingId} ${t.serviceTitle} ${t.customerName} ${t.providerName}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const offset = (safePage - 1) * safeLimit;
    return {
      transactions: filtered.slice(offset, offset + safeLimit).map((t) => normalizeTxn(t)),
      total: filtered.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(filtered.length / safeLimit)),
      summary: {
        completedCount: completed.length,
        grossAmount: completed.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
        platformFees: completed.reduce((sum, t) => sum + (Number(t.platformFee) || 0), 0),
        providerEarnings: completed.reduce((sum, t) => sum + (Number(t.providerEarning) || 0), 0)
      }
    };
  },

  async getTotalSimulatedRevenue() {
    await connectDB();
    if (isMongoConnected()) {
      const agg = await WalletTransaction.aggregate([
        { $match: { paymentStatus: 'Completed' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);
      return agg[0]?.total || 0;
    }
    return getTransactionsCollection()
      .filter((t) => t.paymentStatus === 'Completed')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }
};
