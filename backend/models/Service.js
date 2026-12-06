import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getServicesCollection,
  schedulePersist
} from '../config/db.js';
import { slugify } from './ServiceCategory.js';

const serviceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    categoryId: { type: String, required: true, index: true },
    categoryName: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    price: { type: Number, required: true, min: 0 },
    duration: { type: String, default: '1–2 hrs', trim: true },
    imageUrl: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true }
  },
  { timestamps: true, versionKey: false }
);

export const Service =
  mongoose.models.Service || mongoose.model('Service', serviceSchema);

function normalizeService(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = plain.id || (plain._id ? String(plain._id) : '');
  return {
    ...plain,
    id,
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

export const ServiceModel = {
  async findAll({ includeInactive = true, categoryId = '', search = '' } = {}) {
    await connectDB();
    const searchLower = String(search || '').trim().toLowerCase();

    if (isMongoConnected()) {
      const query = {};
      if (!includeInactive) query.isActive = true;
      if (categoryId) query.categoryId = categoryId;
      if (searchLower) {
        const escaped = searchLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { title: { $regex: escaped, $options: 'i' } },
          { categoryName: { $regex: escaped, $options: 'i' } },
          { description: { $regex: escaped, $options: 'i' } }
        ];
      }
      const docs = await Service.find(query).sort({ createdAt: 1 });
      return docs.map((d) => normalizeService(d));
    }

    return getServicesCollection()
      .filter((s) => {
        if (!includeInactive && s.isActive === false) return false;
        if (categoryId && s.categoryId !== categoryId) return false;
        if (searchLower) {
          const hay = `${s.title} ${s.categoryName} ${s.description}`.toLowerCase();
          if (!hay.includes(searchLower)) return false;
        }
        return true;
      })
      .map((s) => normalizeService(s));
  },

  async findById(id) {
    await connectDB();
    if (!id) return null;

    if (isMongoConnected()) {
      if (mongoose.Types.ObjectId.isValid(id)) {
        const doc = await Service.findById(id);
        if (doc) return normalizeService(doc);
      }
      const bySlug = await Service.findOne({ slug: slugify(id) });
      return normalizeService(bySlug);
    }

    const match = getServicesCollection().find(
      (s) => s.id === id || s.slug === slugify(id)
    );
    return normalizeService(match);
  },

  async countByCategoryId(categoryId) {
    await connectDB();
    if (isMongoConnected()) {
      return Service.countDocuments({ categoryId });
    }
    return getServicesCollection().filter((s) => s.categoryId === categoryId).length;
  },

  async create(data) {
    await connectDB();
    const title = String(data.title || '').trim();
    const slug = slugify(data.slug || title);

    if (isMongoConnected()) {
      const existing = await Service.findOne({ slug });
      if (existing) {
        const err = new Error('A service with this title already exists.');
        err.statusCode = 409;
        throw err;
      }
      const doc = await Service.create({
        title,
        slug,
        categoryId: data.categoryId,
        categoryName: String(data.categoryName || '').trim(),
        description: String(data.description || '').trim(),
        price: Number(data.price) || 0,
        duration: String(data.duration || '1–2 hrs').trim(),
        imageUrl: String(data.imageUrl || '').trim(),
        isActive: data.isActive !== false
      });
      return normalizeService(doc);
    }

    const list = getServicesCollection();
    if (list.some((s) => s.slug === slug)) {
      const err = new Error('A service with this title already exists.');
      err.statusCode = 409;
      throw err;
    }

    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      title,
      slug,
      categoryId: data.categoryId,
      categoryName: String(data.categoryName || '').trim(),
      description: String(data.description || '').trim(),
      price: Number(data.price) || 0,
      duration: String(data.duration || '1–2 hrs').trim(),
      imageUrl: String(data.imageUrl || '').trim(),
      isActive: data.isActive !== false,
      createdAt: now,
      updatedAt: now
    };
    list.push(record);
    await schedulePersist();
    return normalizeService(record);
  },

  async updateById(id, updates) {
    await connectDB();
    const nextUpdates = { ...updates };
    if (nextUpdates.title && !nextUpdates.slug) {
      nextUpdates.slug = slugify(nextUpdates.title);
    }

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await Service.findByIdAndUpdate(
        id,
        { $set: nextUpdates },
        { new: true }
      );
      return normalizeService(doc);
    }

    const list = getServicesCollection();
    const idx = list.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    list[idx] = {
      ...list[idx],
      ...nextUpdates,
      updatedAt: new Date().toISOString()
    };
    await schedulePersist();
    return normalizeService(list[idx]);
  },

  async updateCategoryNameForCategoryId(categoryId, categoryName) {
    await connectDB();
    if (isMongoConnected()) {
      await Service.updateMany({ categoryId }, { $set: { categoryName } });
      return;
    }
    const list = getServicesCollection();
    let changed = false;
    for (const s of list) {
      if (s.categoryId === categoryId) {
        s.categoryName = categoryName;
        changed = true;
      }
    }
    if (changed) await schedulePersist();
  },

  async deleteById(id) {
    await connectDB();
    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await Service.findByIdAndDelete(id);
      return Boolean(res);
    }
    const list = getServicesCollection();
    const idx = list.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    list.splice(idx, 1);
    await schedulePersist();
    return true;
  }
};
