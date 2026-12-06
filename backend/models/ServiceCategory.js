import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  isMongoConnected,
  getCategoriesCollection,
  schedulePersist
} from '../config/db.js';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', trim: true },
    iconName: { type: String, default: 'Wrench', trim: true },
    isActive: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, default: 0 }
  },
  { timestamps: true, versionKey: false }
);

export const ServiceCategory =
  mongoose.models.ServiceCategory ||
  mongoose.model('ServiceCategory', categorySchema);

function normalizeCategory(doc) {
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

export function slugify(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const ServiceCategoryModel = {
  async findAll({ includeInactive = true } = {}) {
    await connectDB();

    if (isMongoConnected()) {
      const query = includeInactive ? {} : { isActive: true };
      const docs = await ServiceCategory.find(query).sort({
        displayOrder: 1,
        createdAt: 1
      });
      return docs.map((d) => normalizeCategory(d));
    }

    let list = getCategoriesCollection();
    if (!includeInactive) {
      list = list.filter((c) => c.isActive !== false);
    }
    return list
      .slice()
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
      .map((c) => normalizeCategory(c));
  },

  async findById(id) {
    await connectDB();
    if (!id) return null;

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await ServiceCategory.findById(id);
      return normalizeCategory(doc);
    }

    const match = getCategoriesCollection().find((c) => c.id === id);
    return normalizeCategory(match);
  },

  async findBySlug(slug) {
    await connectDB();
    const clean = slugify(slug);
    if (!clean) return null;

    if (isMongoConnected()) {
      const doc = await ServiceCategory.findOne({ slug: clean });
      return normalizeCategory(doc);
    }

    const match = getCategoriesCollection().find((c) => c.slug === clean);
    return normalizeCategory(match);
  },

  async create(data) {
    await connectDB();
    const name = String(data.name || '').trim();
    const slug = slugify(data.slug || name);

    if (isMongoConnected()) {
      const existing = await ServiceCategory.findOne({ slug });
      if (existing) {
        const err = new Error('A service category with this name already exists.');
        err.statusCode = 409;
        throw err;
      }
      const doc = await ServiceCategory.create({
        name,
        slug,
        description: String(data.description || '').trim(),
        iconName: String(data.iconName || 'Wrench').trim(),
        isActive: data.isActive !== false,
        displayOrder: Number(data.displayOrder) || 0
      });
      return normalizeCategory(doc);
    }

    const list = getCategoriesCollection();
    if (list.some((c) => c.slug === slug)) {
      const err = new Error('A service category with this name already exists.');
      err.statusCode = 409;
      throw err;
    }

    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      name,
      slug,
      description: String(data.description || '').trim(),
      iconName: String(data.iconName || 'Wrench').trim(),
      isActive: data.isActive !== false,
      displayOrder: Number(data.displayOrder) || 0,
      createdAt: now,
      updatedAt: now
    };
    list.push(record);
    await schedulePersist();
    return normalizeCategory(record);
  },

  async updateById(id, updates) {
    await connectDB();
    const nextUpdates = { ...updates };
    if (nextUpdates.name && !nextUpdates.slug) {
      nextUpdates.slug = slugify(nextUpdates.name);
    }

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await ServiceCategory.findByIdAndUpdate(
        id,
        { $set: nextUpdates },
        { new: true }
      );
      return normalizeCategory(doc);
    }

    const list = getCategoriesCollection();
    const idx = list.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    list[idx] = {
      ...list[idx],
      ...nextUpdates,
      updatedAt: new Date().toISOString()
    };
    await schedulePersist();
    return normalizeCategory(list[idx]);
  },

  async deleteById(id) {
    await connectDB();

    if (isMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await ServiceCategory.findByIdAndDelete(id);
      return Boolean(res);
    }

    const list = getCategoriesCollection();
    const idx = list.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    list.splice(idx, 1);
    await schedulePersist();
    return true;
  }
};
