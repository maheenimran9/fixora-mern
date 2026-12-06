import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getActivityLogsCollection,
  schedulePersist
} from '../config/db.js';

const activityLogSchema = new mongoose.Schema(
  {
    actorId: { type: String, required: true, index: true },
    actorName: { type: String, required: true, trim: true },
    actorRole: { type: String, required: true, trim: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String, required: true, trim: true },
    targetId: { type: String, required: true, trim: true },
    targetLabel: { type: String, default: '', trim: true },
    details: { type: String, default: '', trim: true },
    createdAt: { type: Date, default: Date.now, index: true }
  },
  { versionKey: false }
);

export const ActivityLog =
  mongoose.models.ActivityLog ||
  mongoose.model('ActivityLog', activityLogSchema);

function normalizeActivity(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = plain.id || (plain._id ? String(plain._id) : '');
  return {
    ...plain,
    id,
    createdAt:
      plain.createdAt instanceof Date
        ? plain.createdAt.toISOString()
        : plain.createdAt
  };
}

export const ActivityLogModel = {
  async record({
    actorId,
    actorName,
    actorRole,
    action,
    targetType,
    targetId,
    targetLabel = '',
    details = ''
  }) {
    await connectDB();

    if (isMongoConnected()) {
      const doc = await ActivityLog.create({
        actorId,
        actorName,
        actorRole,
        action,
        targetType,
        targetId: String(targetId),
        targetLabel,
        details
      });
      return normalizeActivity(doc);
    }

    const record = {
      id: crypto.randomUUID(),
      actorId,
      actorName,
      actorRole,
      action,
      targetType,
      targetId: String(targetId),
      targetLabel,
      details,
      createdAt: new Date().toISOString()
    };
    getActivityLogsCollection().push(record);
    await schedulePersist();
    return normalizeActivity(record);
  },

  async findRecent({ page = 1, limit = 20, action = '' } = {}) {
    await connectDB();

    if (isMongoConnected()) {
      const query = action ? { action } : {};
      const safePage = Math.max(1, Number(page) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
      const [docs, total] = await Promise.all([
        ActivityLog.find(query)
          .sort({ createdAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit),
        ActivityLog.countDocuments(query)
      ]);
      return {
        activities: docs.map((d) => normalizeActivity(d)),
        total,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(total / safeLimit))
      };
    }

    let list = getActivityLogsCollection()
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (action) {
      list = list.filter((a) => a.action === action);
    }
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const offset = (safePage - 1) * safeLimit;
    return {
      activities: list.slice(offset, offset + safeLimit).map((a) => normalizeActivity(a)),
      total: list.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(list.length / safeLimit))
    };
  }
};
