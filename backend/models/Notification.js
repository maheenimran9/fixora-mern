import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getNotificationsCollection,
  schedulePersist
} from '../config/db.js';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    bookingId: { type: String, default: null },
    trackingId: { type: String, default: null },
    isRead: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

export const Notification =
  mongoose.models.Notification ||
  mongoose.model('Notification', notificationSchema);

function normalizeNotification(doc) {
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

export const NotificationModel = {
  async create({ userId, type, title, message, bookingId = null, trackingId = null }) {
    await connectDB();

    if (isMongoConnected()) {
      const doc = await Notification.create({
        userId,
        type,
        title,
        message,
        bookingId,
        trackingId,
        isRead: false
      });
      return normalizeNotification(doc);
    }

    const entry = {
      id: crypto.randomUUID(),
      userId,
      type,
      title,
      message,
      bookingId,
      trackingId,
      isRead: false,
      createdAt: new Date().toISOString()
    };
    getNotificationsCollection().push(entry);
    await schedulePersist();
    return entry;
  },

  async findByUserId(userId, limit = 30) {
    await connectDB();

    if (isMongoConnected()) {
      const docs = await Notification.find({ userId })
        .sort({ createdAt: -1 })
        .limit(limit);
      return docs.map((d) => normalizeNotification(d));
    }

    return getNotificationsCollection()
      .filter((n) => n.userId === userId)
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  },

  async markAsRead(notificationId, userId) {
    await connectDB();

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(notificationId)) return null;
      const doc = await Notification.findOneAndUpdate(
        { _id: notificationId, userId },
        { $set: { isRead: true } },
        { new: true }
      );
      return normalizeNotification(doc);
    }

    const list = getNotificationsCollection();
    const item = list.find((n) => n.id === notificationId && n.userId === userId);
    if (!item) return null;
    item.isRead = true;
    await schedulePersist();
    return item;
  },

  async markAllAsRead(userId) {
    await connectDB();

    if (isMongoConnected()) {
      await Notification.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
      return true;
    }

    const list = getNotificationsCollection();
    let changed = false;
    for (const item of list) {
      if (item.userId === userId && !item.isRead) {
        item.isRead = true;
        changed = true;
      }
    }
    if (changed) await schedulePersist();
    return true;
  }
};
