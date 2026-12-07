import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getReviewsCollection,
  schedulePersist
} from '../config/db.js';

const reviewSchema = new mongoose.Schema(
  {
    bookingId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    trackingId: {
      type: String,
      default: '',
      trim: true
    },
    customerId: {
      type: String,
      required: true,
      index: true
    },
    customerName: {
      type: String,
      default: 'Customer',
      trim: true
    },
    customerAvatarUrl: {
      type: String,
      default: '',
      trim: true
    },
    providerId: {
      type: String,
      required: true,
      index: true
    },
    serviceTitle: {
      type: String,
      default: '',
      trim: true
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    comment: {
      type: String,
      default: '',
      maxlength: 500,
      trim: true
    }
  },
  { timestamps: true, versionKey: false }
);

export const Review =
  mongoose.models.Review || mongoose.model('Review', reviewSchema);

function normalizeReview(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = plain.id || (plain._id ? String(plain._id) : '');
  return {
    id,
    bookingId: String(plain.bookingId || ''),
    trackingId: plain.trackingId || '',
    customerId: String(plain.customerId || ''),
    customerName: plain.customerName || 'Customer',
    customerAvatarUrl: plain.customerAvatarUrl || '',
    providerId: String(plain.providerId || ''),
    serviceTitle: plain.serviceTitle || '',
    rating: Number(plain.rating) || 0,
    comment: plain.comment || '',
    createdAt:
      plain.createdAt instanceof Date
        ? plain.createdAt.toISOString()
        : plain.createdAt || new Date().toISOString(),
    updatedAt:
      plain.updatedAt instanceof Date
        ? plain.updatedAt.toISOString()
        : plain.updatedAt || new Date().toISOString()
  };
}

export const ReviewModel = {
  async findByBookingId(bookingId) {
    await connectDB();
    const cleanId = String(bookingId || '').trim();
    if (!cleanId) return null;

    if (isMongoConnected()) {
      const doc = await Review.findOne({ bookingId: cleanId });
      return normalizeReview(doc);
    }

    const found = getReviewsCollection().find((r) => r.bookingId === cleanId);
    return normalizeReview(found);
  },

  async findByCustomerId(customerId) {
    await connectDB();
    const cleanId = String(customerId || '').trim();
    if (!cleanId) return [];

    if (isMongoConnected()) {
      const docs = await Review.find({ customerId: cleanId }).sort({ createdAt: -1 });
      return docs.map((d) => normalizeReview(d));
    }

    return getReviewsCollection()
      .filter((r) => r.customerId === cleanId)
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => normalizeReview(r));
  },

  async findByProviderId(providerId, { limit = 50 } = {}) {
    await connectDB();
    const cleanId = String(providerId || '').trim();
    if (!cleanId) return [];

    if (isMongoConnected()) {
      const docs = await Review.find({ providerId: cleanId })
        .sort({ createdAt: -1 })
        .limit(Math.max(1, Number(limit) || 50));
      return docs.map((d) => normalizeReview(d));
    }

    return getReviewsCollection()
      .filter((r) => r.providerId === cleanId)
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, Math.max(1, Number(limit) || 50))
      .map((r) => normalizeReview(r));
  },

  async create(data) {
    await connectDB();

    if (isMongoConnected()) {
      try {
        const doc = await Review.create({
          bookingId: String(data.bookingId),
          trackingId: String(data.trackingId || ''),
          customerId: String(data.customerId),
          customerName: String(data.customerName || 'Customer').trim(),
          customerAvatarUrl: String(data.customerAvatarUrl || ''),
          providerId: String(data.providerId),
          serviceTitle: String(data.serviceTitle || '').trim(),
          rating: Number(data.rating),
          comment: String(data.comment || '').trim().slice(0, 500)
        });
        return normalizeReview(doc);
      } catch (err) {
        if (err.code === 11000) {
          const dupErr = new Error('You have already reviewed this booking.');
          dupErr.statusCode = 409;
          throw dupErr;
        }
        throw err;
      }
    }

    const reviews = getReviewsCollection();
    if (reviews.some((r) => r.bookingId === String(data.bookingId))) {
      const dupErr = new Error('You have already reviewed this booking.');
      dupErr.statusCode = 409;
      throw dupErr;
    }

    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      bookingId: String(data.bookingId),
      trackingId: String(data.trackingId || ''),
      customerId: String(data.customerId),
      customerName: String(data.customerName || 'Customer').trim(),
      customerAvatarUrl: String(data.customerAvatarUrl || ''),
      providerId: String(data.providerId),
      serviceTitle: String(data.serviceTitle || '').trim(),
      rating: Number(data.rating),
      comment: String(data.comment || '').trim().slice(0, 500),
      createdAt: now,
      updatedAt: now
    };

    reviews.push(record);
    await schedulePersist();
    return normalizeReview(record);
  },

  async calculateProviderStats(providerId) {
    await connectDB();
    const cleanId = String(providerId || '').trim();
    if (!cleanId) return { averageRating: 0, totalReviews: 0 };

    const reviews = await this.findByProviderId(cleanId, { limit: 1000 });
    const totalReviews = reviews.length;
    if (totalReviews === 0) {
      return { averageRating: 0, totalReviews: 0 };
    }
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    const averageRating = Math.round((sum / totalReviews) * 10) / 10;
    return { averageRating, totalReviews };
  }
};
