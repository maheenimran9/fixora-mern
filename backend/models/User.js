import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getUsersCollection,
  schedulePersist,
  runWithWalletLock
} from '../config/db.js';

export const USER_ROLES = ['Customer', 'Provider', 'Admin'];
export const APPROVAL_STATUSES = ['Not Applicable', 'Pending', 'Approved', 'Rejected'];
export const INITIAL_CUSTOMER_DEMO_WALLET = 6000;
export const STANDARD_AVAILABILITY_SLOTS = [
  '08:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '01:00 PM - 03:00 PM',
  '03:00 PM - 05:00 PM',
  '05:00 PM - 07:00 PM'
];

const refreshTokenSubSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Number, required: true }
  },
  { _id: false }
);

const verificationDocSubSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, default: '', trim: true },
    size: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const verificationHistorySubSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'],
      required: true
    },
    actorId: { type: String, default: '' },
    actorName: { type: String, default: '' },
    actorRole: { type: String, default: 'System' },
    note: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: { type: String, default: '', trim: true },
    password: { type: String, required: true },
    avatarUrl: { type: String, default: '', trim: true },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true
    },
    city: { type: String, default: '', trim: true },
    area: { type: String, default: '', trim: true },
    // Provider profile & verification fields
    businessName: { type: String, default: '', trim: true },
    serviceCategory: { type: String, default: '', trim: true },
    shortDescription: { type: String, default: '', trim: true },
    yearsExperience: { type: String, default: '', trim: true },
    documentReference: { type: String, default: '', trim: true },
    verificationDocuments: { type: [verificationDocSubSchema], default: [] },
    verificationHistory: { type: [verificationHistorySubSchema], default: [] },
    approvalStatus: {
      type: String,
      enum: APPROVAL_STATUSES,
      default: 'Not Applicable'
    },
    rejectionReason: { type: String, default: '', trim: true },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: String, default: null },
    isVerified: { type: Boolean, default: false },
    verificationStatus: {
      type: String,
      enum: ['Pending Verification', 'Verified', 'Rejected'],
      default: 'Pending Verification'
    },
    // Email verification fields
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationCodeHash: { type: String, default: null },
    emailVerificationExpires: { type: Number, default: null },
    emailVerificationAttempts: { type: Number, default: 0 },
    emailVerificationLastSentAt: { type: Number, default: null },
    // Password reset fields
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpires: { type: Number, default: null },
    // Provider availability & Customer simulated wallet balance
    isAvailable: { type: Boolean, default: true },
    workingHours: { type: String, default: '09:00 AM - 08:00 PM', trim: true },
    availabilityDays: {
      type: [String],
      default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    },
    availabilitySlots: {
      type: [String],
      default: STANDARD_AVAILABILITY_SLOTS
    },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0, min: 0 },
    walletBalance: { type: Number, default: 0, min: 0 },
    // Account & session fields
    isActive: { type: Boolean, default: true },
    suspendedAt: { type: Date, default: null },
    suspensionReason: { type: String, default: '', trim: true },
    refreshTokens: { type: [refreshTokenSubSchema], default: [] },
    createdAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

export const User =
  mongoose.models.User || mongoose.model('User', userSchema);

function normalizeUserRecord(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = plain.id || (plain._id ? String(plain._id) : '');
  return {
    ...plain,
    id,
    verificationDocuments: (plain.verificationDocuments || []).map((docItem) => ({
      filename: docItem.filename,
      originalName: docItem.originalName,
      mimeType: docItem.mimeType || '',
      size: Number(docItem.size) || 0,
      uploadedAt:
        docItem.uploadedAt instanceof Date
          ? docItem.uploadedAt.toISOString()
          : docItem.uploadedAt || null
    })),
    verificationHistory: (plain.verificationHistory || []).map((entry) => ({
      status: entry.status,
      actorId: entry.actorId || '',
      actorName: entry.actorName || '',
      actorRole: entry.actorRole || 'System',
      note: entry.note || '',
      timestamp:
        entry.timestamp instanceof Date
          ? entry.timestamp.toISOString()
          : entry.timestamp || null
    })),
    suspendedAt:
      plain.suspendedAt instanceof Date
        ? plain.suspendedAt.toISOString()
        : plain.suspendedAt || null,
    createdAt:
      plain.createdAt instanceof Date
        ? plain.createdAt.toISOString()
        : plain.createdAt,
    reviewedAt:
      plain.reviewedAt instanceof Date
        ? plain.reviewedAt.toISOString()
        : plain.reviewedAt || null
  };
}

function resolveProviderApproval(record) {
  if (record.role !== 'Provider') return 'Not Applicable';
  if (['Pending', 'Approved', 'Rejected'].includes(record.approvalStatus)) {
    return record.approvalStatus;
  }
  if (record.verificationStatus === 'Rejected') return 'Rejected';
  return record.isVerified ? 'Approved' : 'Pending';
}

export function sanitizeUser(user) {
  if (!user) return null;
  const record = normalizeUserRecord(user);
  const approvalStatus = resolveProviderApproval(record);

  let verificationStatus = 'Verified';
  let verificationStage = 'VERIFIED';
  if (record.role === 'Provider') {
    if (approvalStatus === 'Approved') {
      verificationStatus = 'Verified';
      verificationStage = 'VERIFIED';
    } else if (approvalStatus === 'Rejected') {
      verificationStatus = 'Rejected';
      verificationStage = 'REJECTED';
    } else if (!record.isEmailVerified) {
      verificationStatus = 'Pending Verification';
      verificationStage = 'UNVERIFIED';
    } else {
      verificationStatus = 'Pending Verification';
      verificationStage = 'PENDING';
    }
  } else if (!record.isEmailVerified && record.role !== 'Admin') {
    verificationStage = 'UNVERIFIED';
  }

  return {
    id: record.id,
    name: record.name,
    email: record.email,
    phone: record.phone || '',
    avatarUrl: record.avatarUrl || '',
    role: record.role,
    city: record.city || '',
    area: record.area || '',
    businessName: record.businessName || '',
    serviceCategory: record.serviceCategory || '',
    shortDescription: record.shortDescription || '',
    yearsExperience: record.yearsExperience || '',
    documentReference: record.documentReference || '',
    verificationDocuments: record.verificationDocuments || [],
    verificationHistory: record.verificationHistory || [],
    isEmailVerified: Boolean(record.isEmailVerified),
    approvalStatus,
    rejectionReason: record.rejectionReason || '',
    reviewedAt: record.reviewedAt || null,
    isVerified: record.role === 'Provider' ? approvalStatus === 'Approved' : Boolean(record.isEmailVerified),
    verificationStatus,
    verificationStage,
    isAvailable: record.isAvailable !== false,
    workingHours: record.workingHours || '09:00 AM - 08:00 PM',
    availabilityDays: Array.isArray(record.availabilityDays)
      ? record.availabilityDays
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    availabilitySlots:
      Array.isArray(record.availabilitySlots) && record.availabilitySlots.length > 0
        ? record.availabilitySlots
        : STANDARD_AVAILABILITY_SLOTS,
    averageRating: Number(record.averageRating) || 0,
    totalReviews: Number(record.totalReviews) || 0,
    walletBalance: Number(record.walletBalance) || 0,
    isActive: record.isActive !== false,
    suspendedAt: record.suspendedAt || null,
    suspensionReason: record.suspensionReason || '',
    createdAt: record.createdAt
  };
}

export const UserModel = {
  async findByEmail(email) {
    await connectDB();
    const normalized = String(email || '').trim().toLowerCase();
    if (!normalized) return null;

    if (isMongoConnected()) {
      const doc = await User.findOne({ email: normalized });
      return normalizeUserRecord(doc);
    }

    return getUsersCollection().find((u) => u.email === normalized) || null;
  },

  async findById(id) {
    await connectDB();
    if (!id) return null;

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await User.findById(id);
      return normalizeUserRecord(doc);
    }

    return getUsersCollection().find((u) => u.id === id) || null;
  },

  async findAdmins() {
    await connectDB();
    if (isMongoConnected()) {
      const docs = await User.find({ role: 'Admin', isActive: { $ne: false } });
      return docs.map((d) => sanitizeUser(normalizeUserRecord(d)));
    }
    return getUsersCollection()
      .filter((u) => u.role === 'Admin' && u.isActive !== false)
      .map((u) => sanitizeUser(u));
  },

  async findProviders({ status } = {}) {
    await connectDB();

    if (isMongoConnected()) {
      const query = { role: 'Provider' };
      if (status && ['Pending', 'Approved', 'Rejected'].includes(status)) {
        query.approvalStatus = status;
      }
      const docs = await User.find(query).sort({ createdAt: -1 });
      return docs.map((d) => sanitizeUser(normalizeUserRecord(d)));
    }

    let list = getUsersCollection().filter((u) => u.role === 'Provider');
    if (status && ['Pending', 'Approved', 'Rejected'].includes(status)) {
      list = list.filter((u) => resolveProviderApproval(u) === status);
    }
    return list
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((u) => sanitizeUser(u));
  },

  async findProvidersPaginated({
    search = '',
    status = '',
    category = '',
    accountStatus = '',
    page = 1,
    limit = 15
  } = {}) {
    await connectDB();
    const searchLower = String(search || '').trim().toLowerCase();
    const categoryLower = String(category || '').trim().toLowerCase();
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 15));

    if (isMongoConnected()) {
      const query = { role: 'Provider' };
      if (status && ['Pending', 'Approved', 'Rejected'].includes(status)) {
        query.approvalStatus = status;
      }
      if (accountStatus === 'active') query.isActive = true;
      if (accountStatus === 'suspended') query.isActive = false;
      if (categoryLower) {
        const escapedCat = categoryLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.serviceCategory = { $regex: escapedCat, $options: 'i' };
      }
      if (searchLower) {
        const escaped = searchLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { name: { $regex: escaped, $options: 'i' } },
          { email: { $regex: escaped, $options: 'i' } },
          { phone: { $regex: escaped, $options: 'i' } },
          { businessName: { $regex: escaped, $options: 'i' } },
          { city: { $regex: escaped, $options: 'i' } },
          { area: { $regex: escaped, $options: 'i' } }
        ];
      }
      const [docs, total] = await Promise.all([
        User.find(query)
          .sort({ createdAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit),
        User.countDocuments(query)
      ]);
      return {
        providers: docs.map((d) => sanitizeUser(normalizeUserRecord(d))),
        total,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(total / safeLimit))
      };
    }

    let list = getUsersCollection().filter((u) => u.role === 'Provider');
    if (status && ['Pending', 'Approved', 'Rejected'].includes(status)) {
      list = list.filter((u) => resolveProviderApproval(u) === status);
    }
    if (accountStatus === 'active') {
      list = list.filter((u) => u.isActive !== false);
    } else if (accountStatus === 'suspended') {
      list = list.filter((u) => u.isActive === false);
    }
    if (categoryLower) {
      list = list.filter((u) =>
        (u.serviceCategory || '').toLowerCase().includes(categoryLower)
      );
    }
    if (searchLower) {
      list = list.filter((u) => {
        const hay = `${u.name} ${u.email} ${u.phone} ${u.businessName} ${u.city} ${u.area}`.toLowerCase();
        return hay.includes(searchLower);
      });
    }
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const offset = (safePage - 1) * safeLimit;
    return {
      providers: list.slice(offset, offset + safeLimit).map((u) => sanitizeUser(u)),
      total: list.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(list.length / safeLimit))
    };
  },

  async findCustomersPaginated({
    search = '',
    accountStatus = '',
    emailVerified = '',
    page = 1,
    limit = 15
  } = {}) {
    await connectDB();
    const searchLower = String(search || '').trim().toLowerCase();
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 15));

    if (isMongoConnected()) {
      const query = { role: 'Customer' };
      if (accountStatus === 'active') query.isActive = true;
      if (accountStatus === 'suspended') query.isActive = false;
      if (emailVerified === 'verified') query.isEmailVerified = true;
      if (emailVerified === 'unverified') query.isEmailVerified = false;
      if (searchLower) {
        const escaped = searchLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { name: { $regex: escaped, $options: 'i' } },
          { email: { $regex: escaped, $options: 'i' } },
          { phone: { $regex: escaped, $options: 'i' } },
          { city: { $regex: escaped, $options: 'i' } },
          { area: { $regex: escaped, $options: 'i' } }
        ];
      }
      const [docs, total] = await Promise.all([
        User.find(query)
          .sort({ createdAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit),
        User.countDocuments(query)
      ]);
      return {
        customers: docs.map((d) => sanitizeUser(normalizeUserRecord(d))),
        total,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(total / safeLimit))
      };
    }

    let list = getUsersCollection().filter((u) => u.role === 'Customer');
    if (accountStatus === 'active') {
      list = list.filter((u) => u.isActive !== false);
    } else if (accountStatus === 'suspended') {
      list = list.filter((u) => u.isActive === false);
    }
    if (emailVerified === 'verified') {
      list = list.filter((u) => Boolean(u.isEmailVerified));
    } else if (emailVerified === 'unverified') {
      list = list.filter((u) => !u.isEmailVerified);
    }
    if (searchLower) {
      list = list.filter((u) => {
        const hay = `${u.name} ${u.email} ${u.phone} ${u.city} ${u.area}`.toLowerCase();
        return hay.includes(searchLower);
      });
    }
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const offset = (safePage - 1) * safeLimit;
    return {
      customers: list.slice(offset, offset + safeLimit).map((u) => sanitizeUser(u)),
      total: list.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(list.length / safeLimit))
    };
  },

  async countByRole(role) {
    await connectDB();

    if (isMongoConnected()) {
      return User.countDocuments({ role });
    }

    return getUsersCollection().filter((u) => u.role === role).length;
  },

  async getStats() {
    await connectDB();

    if (isMongoConnected()) {
      const [
        totalUsers,
        customers,
        providers,
        pendingProviders,
        approvedProviders,
        rejectedProviders,
        suspendedUsers,
        admins
      ] = await Promise.all([
        User.countDocuments({}),
        User.countDocuments({ role: 'Customer' }),
        User.countDocuments({ role: 'Provider' }),
        User.countDocuments({ role: 'Provider', approvalStatus: 'Pending' }),
        User.countDocuments({ role: 'Provider', approvalStatus: 'Approved' }),
        User.countDocuments({ role: 'Provider', approvalStatus: 'Rejected' }),
        User.countDocuments({ isActive: false }),
        User.countDocuments({ role: 'Admin' })
      ]);
      return {
        totalUsers,
        customers,
        providers,
        pendingProviders,
        approvedProviders,
        rejectedProviders,
        suspendedUsers,
        admins
      };
    }

    const users = getUsersCollection();
    const providerUsers = users.filter((u) => u.role === 'Provider');
    return {
      totalUsers: users.length,
      customers: users.filter((u) => u.role === 'Customer').length,
      providers: providerUsers.length,
      pendingProviders: providerUsers.filter((u) => resolveProviderApproval(u) === 'Pending').length,
      approvedProviders: providerUsers.filter((u) => resolveProviderApproval(u) === 'Approved').length,
      rejectedProviders: providerUsers.filter((u) => resolveProviderApproval(u) === 'Rejected').length,
      suspendedUsers: users.filter((u) => u.isActive === false).length,
      admins: users.filter((u) => u.role === 'Admin').length
    };
  },

  async create(data) {
    await connectDB();
    const email = String(data.email || '').trim().toLowerCase();

    if (!USER_ROLES.includes(data.role)) {
      const error = new Error('Invalid user role.');
      error.statusCode = 400;
      throw error;
    }

    const isProvider = data.role === 'Provider';
    const isCustomer = data.role === 'Customer';
    const approvalStatus = isProvider ? 'Pending' : 'Not Applicable';
    const isVerified = isProvider ? false : Boolean(data.isEmailVerified);
    const verificationStatus = isProvider ? 'Pending Verification' : 'Verified';
    const initialWalletBalance =
      typeof data.walletBalance === 'number'
        ? Math.max(0, Math.round(data.walletBalance))
        : isCustomer
          ? INITIAL_CUSTOMER_DEMO_WALLET
          : 0;
    const initialVerificationHistory = isProvider
      ? [
          {
            status: data.isEmailVerified ? 'PENDING' : 'UNVERIFIED',
            actorId: '',
            actorName: String(data.name || '').trim(),
            actorRole: 'Provider',
            note: 'Initial verification application submitted.',
            timestamp: new Date().toISOString()
          }
        ]
      : [];

    if (isMongoConnected()) {
      const existing = await User.findOne({ email });
      if (existing) {
        const error = new Error('An account with this email already exists.');
        error.statusCode = 409;
        throw error;
      }

      const verificationDocs = Array.isArray(data.verificationDocuments)
        ? data.verificationDocuments
        : [];

      const doc = await User.create({
        name: String(data.name || '').trim(),
        email,
        phone: String(data.phone || '').trim(),
        avatarUrl: String(data.avatarUrl || '').trim(),
        password: data.password,
        role: data.role,
        city: String(data.city || '').trim(),
        area: String(data.area || '').trim(),
        businessName: String(data.businessName || '').trim(),
        serviceCategory: String(data.serviceCategory || '').trim(),
        shortDescription: String(data.shortDescription || '').trim(),
        yearsExperience: String(data.yearsExperience || '').trim(),
        documentReference: String(data.documentReference || '').trim(),
        verificationDocuments: verificationDocs,
        verificationHistory: initialVerificationHistory,
        approvalStatus,
        rejectionReason: '',
        reviewedAt: null,
        reviewedBy: null,
        isVerified,
        verificationStatus,
        isEmailVerified: Boolean(data.isEmailVerified),
        emailVerificationCodeHash: data.emailVerificationCodeHash || null,
        emailVerificationExpires: data.emailVerificationExpires || null,
        emailVerificationAttempts: Number(data.emailVerificationAttempts) || 0,
        emailVerificationLastSentAt: data.emailVerificationLastSentAt || null,
        passwordResetTokenHash: null,
        passwordResetExpires: null,
        isAvailable: true,
        workingHours: '09:00 AM - 08:00 PM',
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        availabilitySlots: STANDARD_AVAILABILITY_SLOTS,
        averageRating: 0,
        totalReviews: 0,
        walletBalance: initialWalletBalance,
        isActive: true,
        suspendedAt: null,
        suspensionReason: '',
        refreshTokens: []
      });
      return normalizeUserRecord(doc);
    }

    const users = getUsersCollection();
    if (users.some((u) => u.email === email)) {
      const error = new Error('An account with this email already exists.');
      error.statusCode = 409;
      throw error;
    }

    const verificationDocs = Array.isArray(data.verificationDocuments)
      ? data.verificationDocuments
      : [];

    const user = {
      id: crypto.randomUUID(),
      name: String(data.name || '').trim(),
      email,
      phone: String(data.phone || '').trim(),
      avatarUrl: String(data.avatarUrl || '').trim(),
      password: data.password,
      role: data.role,
      city: String(data.city || '').trim(),
      area: String(data.area || '').trim(),
      businessName: String(data.businessName || '').trim(),
      serviceCategory: String(data.serviceCategory || '').trim(),
      shortDescription: String(data.shortDescription || '').trim(),
      yearsExperience: String(data.yearsExperience || '').trim(),
      documentReference: String(data.documentReference || '').trim(),
      verificationDocuments: verificationDocs,
      verificationHistory: initialVerificationHistory,
      approvalStatus,
      rejectionReason: '',
      reviewedAt: null,
      reviewedBy: null,
      isVerified,
      verificationStatus,
      isEmailVerified: Boolean(data.isEmailVerified),
      emailVerificationCodeHash: data.emailVerificationCodeHash || null,
      emailVerificationExpires: data.emailVerificationExpires || null,
      emailVerificationAttempts: Number(data.emailVerificationAttempts) || 0,
      emailVerificationLastSentAt: data.emailVerificationLastSentAt || null,
      passwordResetTokenHash: null,
      passwordResetExpires: null,
      isAvailable: true,
      workingHours: '09:00 AM - 08:00 PM',
      availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      availabilitySlots: STANDARD_AVAILABILITY_SLOTS,
      averageRating: 0,
      totalReviews: 0,
      walletBalance: initialWalletBalance,
      isActive: true,
      suspendedAt: null,
      suspensionReason: '',
      refreshTokens: [],
      createdAt: new Date().toISOString()
    };

    users.push(user);
    await schedulePersist();
    return user;
  },

  async updateById(userId, updates) {
    await connectDB();

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(userId)) return null;
      const doc = await User.findByIdAndUpdate(
        userId,
        { $set: updates },
        { new: true }
      );
      return normalizeUserRecord(doc);
    }

    const users = getUsersCollection();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    users[idx] = { ...users[idx], ...updates };
    await schedulePersist();
    return users[idx];
  },

  async deleteById(userId) {
    await connectDB();

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(userId)) return false;
      await User.findByIdAndDelete(userId);
      return true;
    }

    const users = getUsersCollection();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) return false;
    users.splice(idx, 1);
    await schedulePersist();
    return true;
  },

  async appendVerificationHistory(userId, entry) {
    await connectDB();
    const record = {
      status: entry.status,
      actorId: String(entry.actorId || ''),
      actorName: String(entry.actorName || ''),
      actorRole: String(entry.actorRole || 'System'),
      note: String(entry.note || '').trim(),
      timestamp: new Date()
    };

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(userId)) return null;
      const doc = await User.findByIdAndUpdate(
        userId,
        { $push: { verificationHistory: record } },
        { new: true }
      );
      return normalizeUserRecord(doc);
    }

    const users = getUsersCollection();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    const prev = Array.isArray(users[idx].verificationHistory)
      ? users[idx].verificationHistory
      : [];
    users[idx].verificationHistory = [
      ...prev,
      { ...record, timestamp: record.timestamp.toISOString() }
    ];
    await schedulePersist();
    return users[idx];
  },

  /**
   * Atomically deduct `amount` from user's wallet ONLY if walletBalance >= amount.
   * Uses conditional $gte $inc in MongoDB and a serialized async lock in local store mode.
   */
  async debitWalletAtomic(userId, amount) {
    const safeAmount = Math.round(Number(amount) || 0);
    if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
      return { ok: false, reason: 'INVALID_AMOUNT', currentBalance: 0 };
    }

    await connectDB();

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return { ok: false, reason: 'USER_NOT_FOUND', currentBalance: 0 };
      }
      const updated = await User.findOneAndUpdate(
        { _id: userId, walletBalance: { $gte: safeAmount } },
        { $inc: { walletBalance: -safeAmount } },
        { new: true }
      );
      if (!updated) {
        const current = await User.findById(userId).select('walletBalance');
        if (!current) {
          return { ok: false, reason: 'USER_NOT_FOUND', currentBalance: 0 };
        }
        return {
          ok: false,
          reason: 'INSUFFICIENT_BALANCE',
          currentBalance: Number(current.walletBalance) || 0
        };
      }
      const newBalance = Number(updated.walletBalance) || 0;
      return {
        ok: true,
        previousBalance: newBalance + safeAmount,
        newBalance,
        user: normalizeUserRecord(updated)
      };
    }

    return runWithWalletLock(async () => {
      await connectDB();
      const users = getUsersCollection();
      const idx = users.findIndex((u) => u.id === userId);
      if (idx === -1) {
        return { ok: false, reason: 'USER_NOT_FOUND', currentBalance: 0 };
      }
      const previousBalance = Math.round(Number(users[idx].walletBalance) || 0);
      if (previousBalance < safeAmount) {
        return {
          ok: false,
          reason: 'INSUFFICIENT_BALANCE',
          currentBalance: previousBalance
        };
      }
      const newBalance = previousBalance - safeAmount;
      users[idx] = { ...users[idx], walletBalance: newBalance };
      await schedulePersist();
      return {
        ok: true,
        previousBalance,
        newBalance,
        user: users[idx]
      };
    });
  },

  /**
   * Atomically credit `amount` to user's wallet.
   */
  async creditWalletAtomic(userId, amount) {
    const safeAmount = Math.round(Number(amount) || 0);
    if (!Number.isFinite(safeAmount) || safeAmount <= 0) {
      return { ok: false, reason: 'INVALID_AMOUNT', currentBalance: 0 };
    }

    await connectDB();

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return { ok: false, reason: 'USER_NOT_FOUND', currentBalance: 0 };
      }
      const updated = await User.findByIdAndUpdate(
        userId,
        { $inc: { walletBalance: safeAmount } },
        { new: true }
      );
      if (!updated) {
        return { ok: false, reason: 'USER_NOT_FOUND', currentBalance: 0 };
      }
      const newBalance = Number(updated.walletBalance) || 0;
      return {
        ok: true,
        previousBalance: Math.max(0, newBalance - safeAmount),
        newBalance,
        user: normalizeUserRecord(updated)
      };
    }

    return runWithWalletLock(async () => {
      await connectDB();
      const users = getUsersCollection();
      const idx = users.findIndex((u) => u.id === userId);
      if (idx === -1) {
        return { ok: false, reason: 'USER_NOT_FOUND', currentBalance: 0 };
      }
      const previousBalance = Math.round(Number(users[idx].walletBalance) || 0);
      const newBalance = previousBalance + safeAmount;
      users[idx] = { ...users[idx], walletBalance: newBalance };
      await schedulePersist();
      return {
        ok: true,
        previousBalance,
        newBalance,
        user: users[idx]
      };
    });
  },

  async addRefreshToken(userId, tokenHash, expiresAt) {
    await connectDB();
    const now = Date.now();

    if (isMongoConnected()) {
      const doc = await User.findById(userId);
      if (!doc) return;
      const active = (doc.refreshTokens || []).filter(
        (entry) => entry.expiresAt > now
      );
      active.push({ tokenHash, expiresAt });
      doc.refreshTokens = active.slice(-10);
      await doc.save();
      return;
    }

    const user = getUsersCollection().find((u) => u.id === userId);
    if (!user) return;
    user.refreshTokens = (user.refreshTokens || []).filter(
      (entry) => entry.expiresAt > now
    );
    user.refreshTokens.push({ tokenHash, expiresAt });
    if (user.refreshTokens.length > 10) {
      user.refreshTokens = user.refreshTokens.slice(-10);
    }
    await schedulePersist();
  },

  async consumeRefreshToken(userId, tokenHash) {
    await connectDB();
    const now = Date.now();

    if (isMongoConnected()) {
      const doc = await User.findById(userId);
      if (!doc) return false;
      const idx = (doc.refreshTokens || []).findIndex(
        (entry) => entry.tokenHash === tokenHash && entry.expiresAt > now
      );
      if (idx === -1) return false;
      doc.refreshTokens.splice(idx, 1);
      await doc.save();
      return true;
    }

    const user = getUsersCollection().find((u) => u.id === userId);
    if (!user) return false;
    const idx = (user.refreshTokens || []).findIndex(
      (entry) => entry.tokenHash === tokenHash && entry.expiresAt > now
    );
    if (idx === -1) return false;
    user.refreshTokens.splice(idx, 1);
    await schedulePersist();
    return true;
  },

  async clearAllRefreshTokens(userId) {
    await connectDB();

    if (isMongoConnected()) {
      await User.findByIdAndUpdate(userId, { $set: { refreshTokens: [] } });
      return;
    }

    const user = getUsersCollection().find((u) => u.id === userId);
    if (!user) return;
    user.refreshTokens = [];
    await schedulePersist();
  },

  async removeRefreshToken(userId, tokenHash) {
    await connectDB();

    if (isMongoConnected()) {
      await User.findByIdAndUpdate(userId, {
        $pull: { refreshTokens: { tokenHash } }
      });
      return;
    }

    const user = getUsersCollection().find((u) => u.id === userId);
    if (!user) return;
    user.refreshTokens = (user.refreshTokens || []).filter(
      (entry) => entry.tokenHash !== tokenHash
    );
    await schedulePersist();
  }
};
