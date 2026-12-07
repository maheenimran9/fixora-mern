import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getTransactionsCollection,
  getCountersMap,
  schedulePersist
} from '../config/db.js';

export const PAYMENT_STATUSES = ['Pending', 'Completed', 'Failed', 'Refunded', 'Voided'];
export const TRANSACTION_TYPES = ['DEBIT', 'CREDIT', 'REFUND', 'EARNING'];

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
    idempotencyKey: {
      type: String,
      default: undefined,
      unique: true,
      sparse: true,
      index: true
    },
    transactionType: {
      type: String,
      enum: TRANSACTION_TYPES,
      default: 'DEBIT',
      index: true
    },
    bookingId: { type: String, default: '', index: true },
    trackingId: { type: String, default: '', index: true },
    customerId: { type: String, default: '', index: true },
    customerName: { type: String, default: '', trim: true },
    providerId: { type: String, default: '', index: true },
    providerName: { type: String, default: '', trim: true },
    serviceTitle: { type: String, default: '', trim: true },
    amount: { type: Number, required: true, min: 0 },
    previousBalance: { type: Number, default: 0, min: 0 },
    newBalance: { type: Number, default: 0, min: 0 },
    platformFee: { type: Number, default: 0, min: 0 },
    providerEarning: { type: Number, default: 0, min: 0 },
    isDemoCredit: { type: Boolean, default: false },
    paymentMethod: { type: String, default: 'Sahulat Wallet' },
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

// Prevent duplicate booking DEBIT/REFUND/EARNING even across different idempotency keys
walletTransactionSchema.index(
  { bookingId: 1, transactionType: 1 },
  {
    unique: true,
    partialFilterExpression: {
      bookingId: { $gt: '' },
      paymentStatus: 'Completed'
    }
  }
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
    transactionType: plain.transactionType || 'DEBIT',
    previousBalance: Number(plain.previousBalance) || 0,
    newBalance: Number(plain.newBalance) || 0,
    isDemoCredit: Boolean(plain.isDemoCredit),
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
  async findByIdempotencyKey(idempotencyKey) {
    await connectDB();
    const cleanKey = String(idempotencyKey || '').trim();
    if (!cleanKey) return null;

    if (isMongoConnected()) {
      const doc = await WalletTransaction.findOne({ idempotencyKey: cleanKey });
      return normalizeTxn(doc);
    }

    const match = getTransactionsCollection().find(
      (t) => t.idempotencyKey === cleanKey
    );
    return normalizeTxn(match);
  },

  async findBookingTransaction(bookingId, transactionType) {
    await connectDB();
    if (!bookingId) return null;

    if (isMongoConnected()) {
      const doc = await WalletTransaction.findOne({
        bookingId,
        transactionType,
        paymentStatus: { $in: ['Completed', 'Refunded'] }
      });
      return normalizeTxn(doc);
    }

    const match = getTransactionsCollection().find(
      (t) =>
        t.bookingId === bookingId &&
        (t.transactionType || 'DEBIT') === transactionType &&
        ['Completed', 'Refunded'].includes(t.paymentStatus)
    );
    return normalizeTxn(match);
  },

  async createEntry({
    idempotencyKey,
    transactionType = 'DEBIT',
    bookingId = '',
    trackingId = '',
    customerId = '',
    customerName = '',
    providerId = '',
    providerName = '',
    serviceTitle = '',
    amount,
    previousBalance = 0,
    newBalance = 0,
    platformFee = 0,
    providerEarning = 0,
    isDemoCredit = false,
    paymentMethod = 'Sahulat Wallet',
    paymentStatus = 'Completed',
    notes = ''
  }) {
    await connectDB();
    const cleanKey = String(idempotencyKey || '').trim() || undefined;

    if (cleanKey) {
      const existingByKey = await this.findByIdempotencyKey(cleanKey);
      if (existingByKey) {
        return { created: false, transaction: existingByKey };
      }
    }

    if (bookingId && ['DEBIT', 'REFUND', 'EARNING'].includes(transactionType) && paymentStatus === 'Completed') {
      const existingBookingTxn = await this.findBookingTransaction(bookingId, transactionType);
      if (existingBookingTxn) {
        return { created: false, transaction: existingBookingTxn };
      }
    }

    const { transactionId, receiptNumber } = await nextTransactionCodes();
    const safeAmount = Math.max(0, Math.round(Number(amount) || 0));

    if (isMongoConnected()) {
      try {
        const doc = await WalletTransaction.create({
          transactionId,
          receiptNumber,
          idempotencyKey: cleanKey,
          transactionType,
          bookingId: String(bookingId || ''),
          trackingId: String(trackingId || ''),
          customerId: String(customerId || ''),
          customerName: String(customerName || ''),
          providerId: String(providerId || ''),
          providerName: String(providerName || ''),
          serviceTitle: String(serviceTitle || ''),
          amount: safeAmount,
          previousBalance: Math.max(0, Math.round(Number(previousBalance) || 0)),
          newBalance: Math.max(0, Math.round(Number(newBalance) || 0)),
          platformFee: Math.max(0, Math.round(Number(platformFee) || 0)),
          providerEarning: Math.max(0, Math.round(Number(providerEarning) || 0)),
          isDemoCredit: Boolean(isDemoCredit),
          paymentMethod,
          paymentStatus,
          notes: String(notes || '').trim(),
          paidAt: new Date()
        });
        return { created: true, transaction: normalizeTxn(doc) };
      } catch (err) {
        if (err.code === 11000) {
          if (cleanKey) {
            const dup = await this.findByIdempotencyKey(cleanKey);
            if (dup) return { created: false, transaction: dup };
          }
          if (bookingId) {
            const dupB = await this.findBookingTransaction(bookingId, transactionType);
            if (dupB) return { created: false, transaction: dupB };
          }
        }
        throw err;
      }
    }

    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      transactionId,
      receiptNumber,
      ...(cleanKey ? { idempotencyKey: cleanKey } : {}),
      transactionType,
      bookingId: String(bookingId || ''),
      trackingId: String(trackingId || ''),
      customerId: String(customerId || ''),
      customerName: String(customerName || ''),
      providerId: String(providerId || ''),
      providerName: String(providerName || ''),
      serviceTitle: String(serviceTitle || ''),
      amount: safeAmount,
      previousBalance: Math.max(0, Math.round(Number(previousBalance) || 0)),
      newBalance: Math.max(0, Math.round(Number(newBalance) || 0)),
      platformFee: Math.max(0, Math.round(Number(platformFee) || 0)),
      providerEarning: Math.max(0, Math.round(Number(providerEarning) || 0)),
      isDemoCredit: Boolean(isDemoCredit),
      paymentMethod,
      paymentStatus,
      notes: String(notes || '').trim(),
      paidAt: now,
      createdAt: now,
      updatedAt: now
    };
    const list = getTransactionsCollection();
    list.push(record);
    await schedulePersist();
    return { created: true, transaction: normalizeTxn(record) };
  },

  async findByBookingId(bookingId) {
    await connectDB();
    if (!bookingId) return null;
    if (isMongoConnected()) {
      const doc = await WalletTransaction.findOne({ bookingId }).sort({ paidAt: -1 });
      return normalizeTxn(doc);
    }
    const matches = getTransactionsCollection()
      .filter((t) => t.bookingId === bookingId)
      .sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));
    return normalizeTxn(matches[0] || null);
  },

  async findAll({ search = '', status = '', type = '', startDate = '', endDate = '', page = 1, limit = 20 } = {}) {
    await connectDB();
    const searchLower = String(search || '').trim().toLowerCase();
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));

    if (isMongoConnected()) {
      const query = {};
      if (status && PAYMENT_STATUSES.includes(status)) {
        query.paymentStatus = status;
      }
      if (type && TRANSACTION_TYPES.includes(type)) {
        query.transactionType = type;
      }
      if (searchLower) {
        const escaped = searchLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { transactionId: { $regex: escaped, $options: 'i' } },
          { receiptNumber: { $regex: escaped, $options: 'i' } },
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

      const [docs, total, allDocs] = await Promise.all([
        WalletTransaction.find(query)
          .sort({ paidAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit),
        WalletTransaction.countDocuments(query),
        WalletTransaction.find({})
      ]);

      const bookingDebits = allDocs.filter(
        (t) => t.transactionType === 'DEBIT' && t.paymentStatus === 'Completed'
      );
      const refunds = allDocs.filter(
        (t) => t.transactionType === 'REFUND' && t.paymentStatus === 'Completed'
      );
      const demoCredits = allDocs.filter(
        (t) => t.transactionType === 'CREDIT' && t.paymentStatus === 'Completed'
      );

      const grossDebits = bookingDebits.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
      const totalRefunded = refunds.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
      const netRevenue = Math.max(0, grossDebits - totalRefunded);

      return {
        transactions: docs.map((d) => normalizeTxn(d)),
        total,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        summary: {
          simulatedRevenue: netRevenue,
          grossBookingVolume: grossDebits,
          platformFees: Math.max(
            0,
            bookingDebits.reduce((sum, t) => sum + (Number(t.platformFee) || 0), 0) -
              refunds.reduce((sum, t) => sum + (Number(t.platformFee) || 0), 0)
          ),
          completedCount: bookingDebits.length,
          refundedAmount: totalRefunded,
          refundedCount: refunds.length,
          demoCreditsIssued: demoCredits.reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
        }
      };
    }

    const all = getTransactionsCollection()
      .slice()
      .sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));

    const bookingDebits = all.filter(
      (t) => (t.transactionType || 'DEBIT') === 'DEBIT' && t.paymentStatus === 'Completed'
    );
    const refunds = all.filter(
      (t) => t.transactionType === 'REFUND' && t.paymentStatus === 'Completed'
    );
    const demoCredits = all.filter(
      (t) => t.transactionType === 'CREDIT' && t.paymentStatus === 'Completed'
    );

    const filtered = all.filter((t) => {
      if (status && PAYMENT_STATUSES.includes(status) && t.paymentStatus !== status) {
        return false;
      }
      if (type && TRANSACTION_TYPES.includes(type) && (t.transactionType || 'DEBIT') !== type) {
        return false;
      }
      if (startDate && new Date(t.paidAt) < new Date(`${startDate}T00:00:00.000Z`)) {
        return false;
      }
      if (endDate && new Date(t.paidAt) > new Date(`${endDate}T23:59:59.999Z`)) {
        return false;
      }
      if (searchLower) {
        const hay = `${t.transactionId} ${t.receiptNumber} ${t.trackingId} ${t.customerName} ${t.providerName} ${t.serviceTitle}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const offset = (safePage - 1) * safeLimit;
    const grossDebits = bookingDebits.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const totalRefunded = refunds.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    return {
      transactions: filtered.slice(offset, offset + safeLimit).map((t) => normalizeTxn(t)),
      total: filtered.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(filtered.length / safeLimit)),
      summary: {
        simulatedRevenue: Math.max(0, grossDebits - totalRefunded),
        grossBookingVolume: grossDebits,
        platformFees: Math.max(
          0,
          bookingDebits.reduce((sum, t) => sum + (Number(t.platformFee) || 0), 0) -
            refunds.reduce((sum, t) => sum + (Number(t.platformFee) || 0), 0)
        ),
        completedCount: bookingDebits.length,
        refundedAmount: totalRefunded,
        refundedCount: refunds.length,
        demoCreditsIssued: demoCredits.reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
      }
    };
  },

  async findByUser({ userId, role, search = '', status = '', type = '', page = 1, limit = 25 } = {}) {
    await connectDB();
    const searchLower = String(search || '').trim().toLowerCase();
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));

    const matchesUser = (t) => {
      if (role === 'Provider') {
        return t.providerId === userId && ['EARNING', 'DEBIT'].includes(t.transactionType || 'DEBIT');
      }
      return t.customerId === userId && ['DEBIT', 'CREDIT', 'REFUND'].includes(t.transactionType || 'DEBIT');
    };

    if (isMongoConnected()) {
      const baseQuery =
        role === 'Provider'
          ? { providerId: userId, transactionType: { $in: ['EARNING', 'DEBIT'] } }
          : { customerId: userId, transactionType: { $in: ['DEBIT', 'CREDIT', 'REFUND'] } };

      const query = { ...baseQuery };
      if (status && PAYMENT_STATUSES.includes(status)) {
        query.paymentStatus = status;
      }
      if (type && TRANSACTION_TYPES.includes(type)) {
        query.transactionType = type;
      }
      if (searchLower) {
        const escaped = searchLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { transactionId: { $regex: escaped, $options: 'i' } },
          { receiptNumber: { $regex: escaped, $options: 'i' } },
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
        WalletTransaction.find(baseQuery)
      ]);

      return buildUserWalletSummaryResponse({
        docs: docs.map((d) => normalizeTxn(d)),
        allForUser: allForUser.map((d) => normalizeTxn(d)),
        total,
        safePage,
        safeLimit,
        role
      });
    }

    const userTxns = getTransactionsCollection()
      .filter(matchesUser)
      .slice()
      .sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt))
      .map((t) => normalizeTxn(t));

    const filtered = userTxns.filter((t) => {
      if (status && PAYMENT_STATUSES.includes(status) && t.paymentStatus !== status) {
        return false;
      }
      if (type && TRANSACTION_TYPES.includes(type) && t.transactionType !== type) {
        return false;
      }
      if (searchLower) {
        const hay = `${t.transactionId} ${t.receiptNumber} ${t.trackingId} ${t.serviceTitle} ${t.customerName} ${t.providerName}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const offset = (safePage - 1) * safeLimit;
    return buildUserWalletSummaryResponse({
      docs: filtered.slice(offset, offset + safeLimit),
      allForUser: userTxns,
      total: filtered.length,
      safePage,
      safeLimit,
      role
    });
  },

  async getTotalSimulatedRevenue() {
    await connectDB();
    const { summary } = await this.findAll({ page: 1, limit: 1 });
    return summary.simulatedRevenue || 0;
  }
};

function buildUserWalletSummaryResponse({ docs, allForUser, total, safePage, safeLimit, role }) {
  const debits = allForUser.filter(
    (t) => t.transactionType === 'DEBIT' && t.paymentStatus === 'Completed'
  );
  const credits = allForUser.filter(
    (t) => t.transactionType === 'CREDIT' && t.paymentStatus === 'Completed'
  );
  const refunds = allForUser.filter(
    (t) => t.transactionType === 'REFUND' && t.paymentStatus === 'Completed'
  );
  const earnings = allForUser.filter(
    (t) => t.transactionType === 'EARNING' && t.paymentStatus === 'Completed'
  );

  const grossSpent = debits.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const refundedTotal = refunds.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const creditsTotal = credits.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  return {
    transactions: docs,
    total,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    summary: {
      completedCount: role === 'Provider' ? earnings.length : debits.length,
      grossAmount: role === 'Provider'
        ? earnings.reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
        : Math.max(0, grossSpent - refundedTotal),
      totalDebits: grossSpent,
      totalCredits: creditsTotal,
      totalRefunds: refundedTotal,
      platformFees: earnings.reduce((sum, t) => sum + (Number(t.platformFee) || 0), 0),
      providerEarnings: earnings.reduce((sum, t) => sum + (Number(t.providerEarning) || 0), 0)
    }
  };
}
