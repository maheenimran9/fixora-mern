import fs from 'node:fs';
import { UserModel, sanitizeUser } from '../models/User.js';
import { BookingModel, BOOKING_STATUSES } from '../models/Booking.js';
import { BookingReceiptModel } from '../models/BookingReceipt.js';
import { NotificationModel } from '../models/Notification.js';
import { ServiceCategoryModel } from '../models/ServiceCategory.js';
import { ServiceModel } from '../models/Service.js';
import { WalletTransactionModel } from '../models/WalletTransaction.js';
import { ActivityLogModel } from '../models/ActivityLog.js';
import { qrService } from './qrService.js';
import { resolveSafeUploadPath } from '../middleware/upload.js';
import { emitToUser, emitToRole } from '../sockets/socketHandler.js';

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function sanitizeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function toCsvDocument(headers, rows) {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell)).join(',')
  );
  return [headerLine, ...bodyLines].join('\r\n');
}

function isWithinDateRange(isoDate, startDate, endDate) {
  if (!isoDate) return false;
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return false;
  if (startDate) {
    const startTs = new Date(`${startDate}T00:00:00.000Z`).getTime();
    if (ts < startTs) return false;
  }
  if (endDate) {
    const endTs = new Date(`${endDate}T23:59:59.999Z`).getTime();
    if (ts > endTs) return false;
  }
  return true;
}

export const adminService = {
  async getAnalyticsOverview() {
    const [
      userStats,
      allBookings,
      simulatedRevenue,
      categories,
      services,
      providers,
      activityPage,
      latestTxnPage
    ] = await Promise.all([
      UserModel.getStats(),
      BookingModel.findAll(),
      WalletTransactionModel.getTotalSimulatedRevenue(),
      ServiceCategoryModel.findAll({ includeInactive: true }),
      ServiceModel.findAll({ includeInactive: true }),
      UserModel.findProviders({}),
      ActivityLogModel.findRecent({ page: 1, limit: 8 }),
      WalletTransactionModel.findAll({ page: 1, limit: 6 })
    ]);

    const statusCounts = Object.fromEntries(BOOKING_STATUSES.map((s) => [s, 0]));
    for (const b of allBookings) {
      statusCounts[b.status] = (statusCounts[b.status] || 0) + 1;
    }

    const activeBookings =
      (statusCounts.Requested || 0) +
      (statusCounts.Accepted || 0) +
      (statusCounts['On the way'] || 0) +
      (statusCounts['In Progress'] || 0);

    // Build last 14 days real trend array
    const trendDays = [];
    const dayIndexMap = new Map();
    const today = new Date();
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCDate(d.getUTCDate() - i);
      const dateKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-PK', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC'
      });
      const entry = { date: dateKey, label, bookings: 0, completed: 0, revenue: 0 };
      dayIndexMap.set(dateKey, entry);
      trendDays.push(entry);
    }

    const categoryAggMap = new Map();
    for (const b of allBookings) {
      const dayKey = String(b.createdAt || '').slice(0, 10);
      const dayEntry = dayIndexMap.get(dayKey);
      if (dayEntry) {
        dayEntry.bookings += 1;
        if (b.status === 'Completed') {
          dayEntry.completed += 1;
          dayEntry.revenue += Number(b.estimatedPrice) || 0;
        }
      }

      const catName = b.serviceCategory || 'General Service';
      if (!categoryAggMap.has(catName)) {
        categoryAggMap.set(catName, {
          category: catName,
          count: 0,
          completed: 0,
          revenue: 0
        });
      }
      const catEntry = categoryAggMap.get(catName);
      catEntry.count += 1;
      if (b.status === 'Completed') {
        catEntry.completed += 1;
        catEntry.revenue += Number(b.estimatedPrice) || 0;
      }
    }

    const bookingsByCategory = Array.from(categoryAggMap.values()).sort(
      (a, b) => b.count - a.count
    );

    const statusDistribution = BOOKING_STATUSES.map((status) => ({
      status,
      count: statusCounts[status] || 0
    }));

    const providerPerfMap = new Map();
    for (const p of providers) {
      providerPerfMap.set(p.id, {
        providerId: p.id,
        name: p.name,
        businessName: p.businessName || p.name,
        serviceCategory: p.serviceCategory,
        city: p.city,
        totalBookings: 0,
        completedBookings: 0,
        revenue: 0
      });
    }
    for (const b of allBookings) {
      if (providerPerfMap.has(b.providerId)) {
        const entry = providerPerfMap.get(b.providerId);
        entry.totalBookings += 1;
        if (b.status === 'Completed') {
          entry.completedBookings += 1;
          entry.revenue += Number(b.estimatedPrice) || 0;
        }
      }
    }
    const topProviders = Array.from(providerPerfMap.values())
      .sort((a, b) => b.completedBookings - a.completedBookings || b.totalBookings - a.totalBookings)
      .slice(0, 6);

    const pendingApps = providers.filter((p) => p.approvalStatus === 'Pending');
    const recentProviderApps = (pendingApps.length > 0 ? pendingApps : providers).slice(0, 6);

    return {
      stats: {
        ...userStats,
        totalBookings: allBookings.length,
        activeBookings,
        completedBookings: statusCounts.Completed || 0,
        cancelledBookings: statusCounts.Cancelled || 0,
        rejectedBookings: statusCounts.Rejected || 0,
        requestedBookings: statusCounts.Requested || 0,
        simulatedRevenue,
        totalCategories: categories.length,
        activeCategories: categories.filter((c) => c.isActive !== false).length,
        totalServices: services.length,
        activeServices: services.filter((s) => s.isActive !== false).length
      },
      charts: {
        bookingTrends: trendDays,
        bookingsByCategory,
        statusDistribution,
        providerPerformance: topProviders
      },
      recent: {
        recentBookings: allBookings.slice(0, 6),
        recentProviderApps,
        recentActivities: activityPage.activities,
        latestTransactions: latestTxnPage.transactions || []
      }
    };
  },

  async listProviders({ search = '', status = '', category = '', accountStatus = '', page = 1, limit = 15 } = {}) {
    const [result, userStats, allBookings] = await Promise.all([
      UserModel.findProvidersPaginated({
        search,
        status,
        category,
        accountStatus,
        page,
        limit
      }),
      UserModel.getStats(),
      BookingModel.findAll()
    ]);

    const bookingSummaryMap = new Map();
    for (const b of allBookings) {
      if (!bookingSummaryMap.has(b.providerId)) {
        bookingSummaryMap.set(b.providerId, { total: 0, completed: 0, active: 0 });
      }
      const entry = bookingSummaryMap.get(b.providerId);
      entry.total += 1;
      if (b.status === 'Completed') entry.completed += 1;
      if (['Requested', 'Accepted', 'On the way', 'In Progress'].includes(b.status)) {
        entry.active += 1;
      }
    }

    const enriched = result.providers.map((p) => ({
      ...p,
      bookingSummary: bookingSummaryMap.get(p.id) || { total: 0, completed: 0, active: 0 }
    }));

    return {
      providers: enriched,
      total: result.total,
      page: result.page,
      totalPages: result.totalPages,
      stats: userStats
    };
  },

  async getProviderDetail(providerId) {
    const raw = await UserModel.findById(providerId);
    if (!raw || raw.role !== 'Provider') {
      throw createHttpError(404, 'Provider account not found.');
    }
    const provider = sanitizeUser(raw);
    const bookings = await BookingModel.findByProviderId(provider.id);
    const completedBookings = bookings.filter((b) => b.status === 'Completed');
    return {
      provider,
      bookings,
      summary: {
        totalBookings: bookings.length,
        completedBookings: completedBookings.length,
        cancelledBookings: bookings.filter((b) => b.status === 'Cancelled').length,
        simulatedEarnings: completedBookings.reduce(
          (sum, b) => sum + (Number(b.estimatedPrice) || 0),
          0
        )
      }
    };
  },

  async getProviderDocumentFile({ providerId, filename }) {
    const raw = await UserModel.findById(providerId);
    if (!raw || raw.role !== 'Provider') {
      throw createHttpError(404, 'Provider account not found.');
    }
    const docs = raw.verificationDocuments || [];
    const docMeta = docs.find((d) => d.filename === filename);
    if (!docMeta) {
      throw createHttpError(404, 'Verification document not found for this provider.');
    }
    const filePath = resolveSafeUploadPath('documents', filename);
    if (!filePath || !fs.existsSync(filePath)) {
      throw createHttpError(404, 'Uploaded verification file is no longer available on disk.');
    }
    return { filePath, docMeta };
  },

  async listCustomers({ search = '', accountStatus = '', emailVerified = '', page = 1, limit = 15 } = {}) {
    const [result, allBookings] = await Promise.all([
      UserModel.findCustomersPaginated({
        search,
        accountStatus,
        emailVerified,
        page,
        limit
      }),
      BookingModel.findAll()
    ]);

    const bookingStatsMap = new Map();
    for (const b of allBookings) {
      if (!bookingStatsMap.has(b.customerId)) {
        bookingStatsMap.set(b.customerId, { totalBookings: 0, completedBookings: 0, totalSpent: 0 });
      }
      const entry = bookingStatsMap.get(b.customerId);
      entry.totalBookings += 1;
      if (b.status === 'Completed') {
        entry.completedBookings += 1;
        entry.totalSpent += Number(b.estimatedPrice) || 0;
      }
    }

    const customers = result.customers.map((c) => ({
      ...c,
      bookingSummary: bookingStatsMap.get(c.id) || {
        totalBookings: 0,
        completedBookings: 0,
        totalSpent: 0
      }
    }));

    return {
      customers,
      total: result.total,
      page: result.page,
      totalPages: result.totalPages
    };
  },

  async getCustomerDetail(customerId) {
    const raw = await UserModel.findById(customerId);
    if (!raw || raw.role !== 'Customer') {
      throw createHttpError(404, 'Customer account not found.');
    }
    const customer = sanitizeUser(raw);
    const bookings = await BookingModel.findByCustomerId(customer.id);
    const completed = bookings.filter((b) => b.status === 'Completed');
    return {
      customer,
      bookings,
      summary: {
        totalBookings: bookings.length,
        completedBookings: completed.length,
        cancelledBookings: bookings.filter((b) => b.status === 'Cancelled').length,
        totalSpent: completed.reduce((sum, b) => sum + (Number(b.estimatedPrice) || 0), 0)
      }
    };
  },

  async toggleUserAccountStatus({ admin, userId, expectedRole, isActive, reason = '' }) {
    if (typeof isActive !== 'boolean') {
      throw createHttpError(400, 'Please specify isActive (true or false).');
    }
    const raw = await UserModel.findById(userId);
    if (!raw || (expectedRole && raw.role !== expectedRole)) {
      throw createHttpError(404, `${expectedRole || 'User'} account not found.`);
    }
    if (raw.role === 'Admin' || raw.id === admin.id) {
      throw createHttpError(403, 'Admin accounts cannot be suspended via this endpoint.');
    }

    const cleanReason = String(reason || '').trim();
    if (!isActive && cleanReason.length < 4) {
      throw createHttpError(400, 'Please provide a brief suspension reason (at least 4 characters).');
    }

    const updated = await UserModel.updateById(raw.id, {
      isActive,
      suspendedAt: isActive ? null : new Date(),
      suspensionReason: isActive ? '' : cleanReason
    });

    if (!isActive) {
      await UserModel.clearAllRefreshTokens(raw.id);
      emitToUser(raw.id, 'session:revoked', {
        reason: `Account suspended by Admin: ${cleanReason}`,
        revokedAt: new Date().toISOString()
      });
    }

    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: isActive
        ? `${raw.role.toLowerCase()}_reactivated`
        : `${raw.role.toLowerCase()}_suspended`,
      targetType: raw.role,
      targetId: raw.id,
      targetLabel: raw.businessName || raw.name,
      details: isActive
        ? `Reactivated ${raw.role.toLowerCase()} account (${raw.email}).`
        : `Suspended ${raw.role.toLowerCase()} account (${raw.email}): ${cleanReason}`
    });

    return sanitizeUser(updated);
  },

  async listBookings({ search = '', status = '', category = '', city = '', page = 1, limit = 15 } = {}) {
    const allBookings = await BookingModel.findAll();
    const searchLower = String(search || '').trim().toLowerCase();
    const categoryLower = String(category || '').trim().toLowerCase();
    const cityLower = String(city || '').trim().toLowerCase();

    const filtered = allBookings.filter((b) => {
      if (status && BOOKING_STATUSES.includes(status) && b.status !== status) {
        return false;
      }
      if (categoryLower && !(b.serviceCategory || '').toLowerCase().includes(categoryLower)) {
        return false;
      }
      if (cityLower) {
        const loc = `${b.city || ''} ${b.area || ''}`.toLowerCase();
        if (!loc.includes(cityLower)) return false;
      }
      if (searchLower) {
        const hay = `${b.trackingId} ${b.customerName} ${b.customerEmail} ${b.providerName} ${b.providerBusinessName} ${b.serviceTitle} ${b.area} ${b.city}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 15));
    const offset = (safePage - 1) * safeLimit;

    return {
      bookings: filtered.slice(offset, offset + safeLimit),
      total: filtered.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(filtered.length / safeLimit))
    };
  },

  async getBookingDetail(bookingId) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    const transaction = await WalletTransactionModel.findByBookingId(booking.id);
    return { booking, transaction };
  },

  async listCategories() {
    const [categories, services] = await Promise.all([
      ServiceCategoryModel.findAll({ includeInactive: true }),
      ServiceModel.findAll({ includeInactive: true })
    ]);
    const countMap = new Map();
    for (const s of services) {
      countMap.set(s.categoryId, (countMap.get(s.categoryId) || 0) + 1);
    }
    return categories.map((cat) => ({
      ...cat,
      serviceCount: countMap.get(cat.id) || 0
    }));
  },

  async createCategory({ admin, payload }) {
    const name = String(payload?.name || '').trim();
    if (name.length < 2) {
      throw createHttpError(400, 'Category name must be at least 2 characters.');
    }
    const created = await ServiceCategoryModel.create({
      name,
      description: payload?.description || '',
      iconName: payload?.iconName || 'Wrench',
      isActive: payload?.isActive !== false,
      displayOrder: Number(payload?.displayOrder) || 0
    });

    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'category_created',
      targetType: 'ServiceCategory',
      targetId: created.id,
      targetLabel: created.name,
      details: `Created service category "${created.name}".`
    });
    emitToRole('Admin', 'admin:catalog-updated', { type: 'category', item: created });
    return created;
  },

  async updateCategory({ admin, categoryId, payload }) {
    const existing = await ServiceCategoryModel.findById(categoryId);
    if (!existing) {
      throw createHttpError(404, 'Service category not found.');
    }

    const updates = {};
    if (payload?.name !== undefined) {
      const cleanName = String(payload.name).trim();
      if (cleanName.length < 2) {
        throw createHttpError(400, 'Category name must be at least 2 characters.');
      }
      updates.name = cleanName;
    }
    if (payload?.description !== undefined) {
      updates.description = String(payload.description).trim();
    }
    if (payload?.iconName !== undefined) {
      updates.iconName = String(payload.iconName).trim() || 'Wrench';
    }
    if (payload?.isActive !== undefined) {
      updates.isActive = Boolean(payload.isActive);
    }
    if (payload?.displayOrder !== undefined) {
      updates.displayOrder = Number(payload.displayOrder) || 0;
    }

    const updated = await ServiceCategoryModel.updateById(categoryId, updates);
    if (updates.name && updates.name !== existing.name) {
      await ServiceModel.updateCategoryNameForCategoryId(categoryId, updates.name);
    }

    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'category_updated',
      targetType: 'ServiceCategory',
      targetId: updated.id,
      targetLabel: updated.name,
      details: `Updated category "${updated.name}" (${updated.isActive ? 'Active' : 'Inactive'}).`
    });
    emitToRole('Admin', 'admin:catalog-updated', { type: 'category', item: updated });
    return updated;
  },

  async deleteCategory({ admin, categoryId }) {
    const existing = await ServiceCategoryModel.findById(categoryId);
    if (!existing) {
      throw createHttpError(404, 'Service category not found.');
    }

    const linkedServicesCount = await ServiceModel.countByCategoryId(categoryId);
    if (linkedServicesCount > 0) {
      throw createHttpError(
        409,
        `Cannot delete "${existing.name}" because ${linkedServicesCount} service(s) belong to it. Deactivate it or reassign services first.`
      );
    }

    const allBookings = await BookingModel.findAll();
    const hasReferencedBookings = allBookings.some(
      (b) => (b.serviceCategory || '').trim().toLowerCase() === existing.name.toLowerCase()
    );
    if (hasReferencedBookings) {
      throw createHttpError(
        409,
        `Cannot delete "${existing.name}" because existing bookings reference this category. Deactivate it instead.`
      );
    }

    await ServiceCategoryModel.deleteById(categoryId);
    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'category_deleted',
      targetType: 'ServiceCategory',
      targetId: existing.id,
      targetLabel: existing.name,
      details: `Deleted unused service category "${existing.name}".`
    });
    return { deleted: true, id: categoryId };
  },

  async listServices({ categoryId = '', search = '', includeInactive = true } = {}) {
    return ServiceModel.findAll({
      includeInactive,
      categoryId,
      search
    });
  },

  async createService({ admin, payload, uploadedFile = null }) {
    const title = String(payload?.title || '').trim();
    const categoryId = String(payload?.categoryId || '').trim();
    const price = Number(payload?.price);

    if (title.length < 2) {
      throw createHttpError(400, 'Service title must be at least 2 characters.');
    }
    if (!categoryId) {
      throw createHttpError(400, 'Please select a service category.');
    }
    if (!Number.isFinite(price) || price < 0) {
      throw createHttpError(400, 'Please enter a valid starting price in PKR.');
    }

    const category = await ServiceCategoryModel.findById(categoryId);
    if (!category) {
      throw createHttpError(404, 'Selected service category does not exist.');
    }

    const imageUrl = uploadedFile
      ? `/api/services/images/${uploadedFile.filename}`
      : String(payload?.imageUrl || '').trim();

    const isActive =
      payload?.isActive === undefined
        ? true
        : String(payload.isActive) !== 'false' && payload.isActive !== false;

    const created = await ServiceModel.create({
      title,
      categoryId: category.id,
      categoryName: category.name,
      description: String(payload?.description || '').trim(),
      price,
      duration: String(payload?.duration || '1–2 hrs').trim(),
      imageUrl,
      isActive
    });

    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'service_created',
      targetType: 'Service',
      targetId: created.id,
      targetLabel: created.title,
      details: `Created service "${created.title}" under "${category.name}" (PKR ${created.price}).`
    });
    emitToRole('Admin', 'admin:catalog-updated', { type: 'service', item: created });
    return created;
  },

  async updateService({ admin, serviceId, payload, uploadedFile = null }) {
    const existing = await ServiceModel.findById(serviceId);
    if (!existing) {
      throw createHttpError(404, 'Service not found.');
    }

    const updates = {};
    if (payload?.title !== undefined) {
      const cleanTitle = String(payload.title).trim();
      if (cleanTitle.length < 2) {
        throw createHttpError(400, 'Service title must be at least 2 characters.');
      }
      updates.title = cleanTitle;
    }
    if (payload?.categoryId !== undefined && payload.categoryId !== existing.categoryId) {
      const category = await ServiceCategoryModel.findById(payload.categoryId);
      if (!category) {
        throw createHttpError(404, 'Selected category does not exist.');
      }
      updates.categoryId = category.id;
      updates.categoryName = category.name;
    }
    if (payload?.description !== undefined) {
      updates.description = String(payload.description).trim();
    }
    if (payload?.duration !== undefined) {
      updates.duration = String(payload.duration).trim() || '1–2 hrs';
    }
    if (payload?.price !== undefined) {
      const price = Number(payload.price);
      if (!Number.isFinite(price) || price < 0) {
        throw createHttpError(400, 'Please enter a valid price in PKR.');
      }
      updates.price = price;
    }
    if (payload?.isActive !== undefined) {
      updates.isActive =
        String(payload.isActive) !== 'false' && payload.isActive !== false;
    }
    if (uploadedFile) {
      updates.imageUrl = `/api/services/images/${uploadedFile.filename}`;
    } else if (payload?.imageUrl !== undefined) {
      updates.imageUrl = String(payload.imageUrl).trim();
    }

    const updated = await ServiceModel.updateById(existing.id, updates);

    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'service_updated',
      targetType: 'Service',
      targetId: updated.id,
      targetLabel: updated.title,
      details: `Updated service "${updated.title}" (${updated.isActive ? 'Active' : 'Inactive'}, PKR ${updated.price}).`
    });
    emitToRole('Admin', 'admin:catalog-updated', { type: 'service', item: updated });
    return updated;
  },

  async deleteService({ admin, serviceId }) {
    const existing = await ServiceModel.findById(serviceId);
    if (!existing) {
      throw createHttpError(404, 'Service not found.');
    }

    const allBookings = await BookingModel.findAll();
    const hasBookings = allBookings.some(
      (b) =>
        b.serviceId === existing.id ||
        b.serviceId === existing.slug ||
        (b.serviceTitle || '').trim().toLowerCase() === existing.title.toLowerCase()
    );
    if (hasBookings) {
      throw createHttpError(
        409,
        `Cannot delete "${existing.title}" because existing bookings reference this service. Deactivate it instead.`
      );
    }

    await ServiceModel.deleteById(existing.id);
    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'service_deleted',
      targetType: 'Service',
      targetId: existing.id,
      targetLabel: existing.title,
      details: `Deleted unused service "${existing.title}".`
    });
    return { deleted: true, id: existing.id };
  },

  async listTransactions(filters = {}) {
    return WalletTransactionModel.findAll(filters);
  },

  async getReports({ startDate = '', endDate = '', category = '', city = '' } = {}) {
    const [allBookings, providers, txnResult] = await Promise.all([
      BookingModel.findAll(),
      UserModel.findProviders({}),
      WalletTransactionModel.findAll({ startDate, endDate, page: 1, limit: 1000 })
    ]);

    const catLower = String(category || '').trim().toLowerCase();
    const cityLower = String(city || '').trim().toLowerCase();

    const filteredBookings = allBookings.filter((b) => {
      if ((startDate || endDate) && !isWithinDateRange(b.createdAt, startDate, endDate)) {
        return false;
      }
      if (catLower && !(b.serviceCategory || '').toLowerCase().includes(catLower)) {
        return false;
      }
      if (cityLower) {
        const loc = `${b.city || ''} ${b.area || ''}`.toLowerCase();
        if (!loc.includes(cityLower)) return false;
      }
      return true;
    });

    const completed = filteredBookings.filter((b) => b.status === 'Completed');
    const cancelled = filteredBookings.filter((b) => b.status === 'Cancelled');
    const rejected = filteredBookings.filter((b) => b.status === 'Rejected');
    const active = filteredBookings.filter((b) =>
      ['Requested', 'Accepted', 'On the way', 'In Progress'].includes(b.status)
    );

    const byCategoryMap = new Map();
    const byAreaMap = new Map();
    const providerPerfMap = new Map();

    for (const p of providers) {
      providerPerfMap.set(p.id, {
        providerId: p.id,
        name: p.name,
        businessName: p.businessName || p.name,
        serviceCategory: p.serviceCategory,
        city: p.city,
        approvalStatus: p.approvalStatus,
        totalBookings: 0,
        completedBookings: 0,
        cancelledBookings: 0,
        rejectedBookings: 0,
        revenue: 0
      });
    }

    for (const b of filteredBookings) {
      const catKey = b.serviceCategory || 'Uncategorized';
      if (!byCategoryMap.has(catKey)) {
        byCategoryMap.set(catKey, {
          category: catKey,
          bookingsCount: 0,
          completedCount: 0,
          cancelledCount: 0,
          revenue: 0
        });
      }
      const catEntry = byCategoryMap.get(catKey);
      catEntry.bookingsCount += 1;
      if (b.status === 'Completed') {
        catEntry.completedCount += 1;
        catEntry.revenue += Number(b.estimatedPrice) || 0;
      } else if (b.status === 'Cancelled') {
        catEntry.cancelledCount += 1;
      }

      const areaKey = [b.city, b.area].filter(Boolean).join(' — ') || 'Unspecified';
      if (!byAreaMap.has(areaKey)) {
        byAreaMap.set(areaKey, {
          location: areaKey,
          bookingsCount: 0,
          completedCount: 0,
          cancelledCount: 0,
          revenue: 0
        });
      }
      const areaEntry = byAreaMap.get(areaKey);
      areaEntry.bookingsCount += 1;
      if (b.status === 'Completed') {
        areaEntry.completedCount += 1;
        areaEntry.revenue += Number(b.estimatedPrice) || 0;
      } else if (b.status === 'Cancelled') {
        areaEntry.cancelledCount += 1;
      }

      if (providerPerfMap.has(b.providerId)) {
        const perf = providerPerfMap.get(b.providerId);
        perf.totalBookings += 1;
        if (b.status === 'Completed') {
          perf.completedBookings += 1;
          perf.revenue += Number(b.estimatedPrice) || 0;
        } else if (b.status === 'Cancelled') {
          perf.cancelledBookings += 1;
        } else if (b.status === 'Rejected') {
          perf.rejectedBookings += 1;
        }
      }
    }

    const totalRevenue = completed.reduce(
      (sum, b) => sum + (Number(b.estimatedPrice) || 0),
      0
    );
    const completionRate =
      filteredBookings.length > 0
        ? Math.round((completed.length / filteredBookings.length) * 100)
        : 0;

    return {
      summary: {
        totalBookings: filteredBookings.length,
        completedBookings: completed.length,
        cancelledBookings: cancelled.length,
        rejectedBookings: rejected.length,
        activeBookings: active.length,
        completionRate,
        simulatedRevenue: totalRevenue,
        settledTransactionsCount: txnResult.transactions.length,
        platformFees: Math.round(totalRevenue * 0.1)
      },
      byCategory: Array.from(byCategoryMap.values()).sort(
        (a, b) => b.bookingsCount - a.bookingsCount
      ),
      byArea: Array.from(byAreaMap.values()).sort(
        (a, b) => b.bookingsCount - a.bookingsCount
      ),
      providerPerformance: Array.from(providerPerfMap.values())
        .sort((a, b) => b.completedBookings - a.completedBookings || b.totalBookings - a.totalBookings)
    };
  },

  async exportReportCsv({ type = 'bookings', startDate = '', endDate = '', category = '', city = '' } = {}) {
    if (type === 'providers') {
      const report = await this.getReports({ startDate, endDate, category, city });
      const headers = [
        'Provider Name',
        'Business Name',
        'Category',
        'City',
        'Approval Status',
        'Total Bookings',
        'Completed Bookings',
        'Cancelled Bookings',
        'Rejected Bookings',
        'Simulated Revenue (PKR)'
      ];
      const rows = report.providerPerformance.map((p) => [
        p.name,
        p.businessName,
        p.serviceCategory,
        p.city,
        p.approvalStatus,
        p.totalBookings,
        p.completedBookings,
        p.cancelledBookings,
        p.rejectedBookings,
        p.revenue
      ]);
      return {
        filename: `sahulat-providers-report-${new Date().toISOString().slice(0, 10)}.csv`,
        csv: toCsvDocument(headers, rows)
      };
    }

    if (type === 'transactions') {
      const result = await WalletTransactionModel.findAll({
        startDate,
        endDate,
        page: 1,
        limit: 5000
      });
      const headers = [
        'Transaction ID',
        'Receipt Number',
        'Booking Tracking ID',
        'Customer Name',
        'Provider Name',
        'Service',
        'Amount (PKR)',
        'Platform Fee (PKR)',
        'Provider Earning (PKR)',
        'Payment Status',
        'Paid At'
      ];
      const rows = result.transactions.map((t) => [
        t.transactionId,
        t.receiptNumber,
        t.trackingId,
        t.customerName,
        t.providerName,
        t.serviceTitle,
        t.amount,
        t.platformFee,
        t.providerEarning,
        t.paymentStatus,
        t.paidAt
      ]);
      return {
        filename: `sahulat-transactions-report-${new Date().toISOString().slice(0, 10)}.csv`,
        csv: toCsvDocument(headers, rows)
      };
    }

    // Default: bookings report CSV
    const allBookings = await BookingModel.findAll();
    const catLower = String(category || '').trim().toLowerCase();
    const cityLower = String(city || '').trim().toLowerCase();
    const filtered = allBookings.filter((b) => {
      if ((startDate || endDate) && !isWithinDateRange(b.createdAt, startDate, endDate)) {
        return false;
      }
      if (catLower && !(b.serviceCategory || '').toLowerCase().includes(catLower)) {
        return false;
      }
      if (cityLower) {
        const loc = `${b.city || ''} ${b.area || ''}`.toLowerCase();
        if (!loc.includes(cityLower)) return false;
      }
      return true;
    });

    const headers = [
      'Tracking ID',
      'Service',
      'Category',
      'Customer Name',
      'Customer Email',
      'Provider Business',
      'City',
      'Area',
      'Scheduled Date',
      'Scheduled Time',
      'Status',
      'Estimated Price (PKR)',
      'Created At'
    ];
    const rows = filtered.map((b) => [
      b.trackingId,
      b.serviceTitle,
      b.serviceCategory,
      b.customerName,
      b.customerEmail,
      b.providerBusinessName || b.providerName,
      b.city,
      b.area,
      b.scheduledDate,
      b.scheduledTime,
      b.status,
      b.estimatedPrice,
      b.createdAt
    ]);
    return {
      filename: `sahulat-bookings-report-${new Date().toISOString().slice(0, 10)}.csv`,
      csv: toCsvDocument(headers, rows)
    };
  },

  async listAdminNotifications(adminId) {
    const notifications = await NotificationModel.findByUserId(adminId, 40);
    return {
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length
    };
  },

  async listActivities({ page = 1, limit = 20, action = '' } = {}) {
    return ActivityLogModel.findRecent({ page, limit, action });
  },

  async listReceipts({ search = '', status = '', page = 1, limit = 15, originHint } = {}) {
    const allBookings = await BookingModel.findAll();
    // Ensure existing bookings all have a QR receipt record idempotently
    await Promise.all(
      allBookings.map((b) => BookingReceiptModel.createOrGetForBooking(b))
    );

    const searchLower = String(search || '').trim().toLowerCase();
    const bookingMap = new Map(allBookings.map((b) => [b.id, b]));
    const allReceiptsPage = await BookingReceiptModel.findAll({ page: 1, limit: 500 });

    const enriched = allReceiptsPage.receipts
      .map((receipt) => {
        const booking = bookingMap.get(receipt.bookingId);
        if (!booking) return null;
        return { receipt, booking };
      })
      .filter(Boolean)
      .filter(({ receipt, booking }) => {
        if (status && status !== 'All' && receipt.status !== status) return false;
        if (searchLower) {
          const hay = `${receipt.trackingId} ${receipt.receiptNumber} ${booking.serviceTitle} ${booking.customerName} ${booking.providerBusinessName || booking.providerName}`.toLowerCase();
          if (!hay.includes(searchLower)) return false;
        }
        return true;
      });

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 15));
    const offset = (safePage - 1) * safeLimit;
    const sliced = enriched.slice(offset, offset + safeLimit);

    const items = await Promise.all(
      sliced.map(async ({ receipt, booking }) => {
        const trackingUrl = qrService.resolveTrackingUrl(receipt.publicToken, originHint);
        const { qrDataUrl } = await qrService.generateQrAssets(trackingUrl);
        return {
          receipt,
          booking,
          trackingUrl,
          qrDataUrl
        };
      })
    );

    return {
      receipts: items,
      total: enriched.length,
      page: safePage,
      totalPages: Math.max(1, Math.ceil(enriched.length / safeLimit))
    };
  },

  async regenerateReceipt({ admin, bookingId, originHint }) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    await BookingReceiptModel.createOrGetForBooking(booking);
    const updatedReceipt = await BookingReceiptModel.regenerateToken({ bookingId: booking.id });
    if (!updatedReceipt) {
      throw createHttpError(404, 'Booking receipt not found.');
    }

    const trackingUrl = qrService.resolveTrackingUrl(updatedReceipt.publicToken, originHint);
    const { qrDataUrl } = await qrService.generateQrAssets(trackingUrl);

    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'qr_receipt_regenerated',
      targetType: 'BookingReceipt',
      targetId: updatedReceipt.id,
      targetLabel: booking.trackingId,
      details: `Regenerated public QR tracking token for ${booking.trackingId} (${updatedReceipt.receiptNumber}).`
    });

    emitToRole('Admin', 'admin:receipt-updated', { receipt: updatedReceipt, bookingId: booking.id });
    return {
      receipt: updatedReceipt,
      booking,
      trackingUrl,
      qrDataUrl
    };
  },

  async revokeReceipt({ admin, bookingId, reason = '' }) {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    await BookingReceiptModel.createOrGetForBooking(booking);
    const updatedReceipt = await BookingReceiptModel.revokeByBookingId({
      bookingId: booking.id,
      adminId: admin.id,
      reason: String(reason || '').trim() || 'Revoked by Admin'
    });

    await ActivityLogModel.record({
      actorId: admin.id,
      actorName: admin.name,
      actorRole: 'Admin',
      action: 'qr_receipt_revoked',
      targetType: 'BookingReceipt',
      targetId: updatedReceipt.id,
      targetLabel: booking.trackingId,
      details: `Revoked QR tracking token for ${booking.trackingId}: ${updatedReceipt.revokedReason}`
    });

    emitToRole('Admin', 'admin:receipt-updated', { receipt: updatedReceipt, bookingId: booking.id });
    return {
      receipt: updatedReceipt,
      booking
    };
  }
};
