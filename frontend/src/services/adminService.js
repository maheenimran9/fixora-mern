import { api } from './api';

export const adminService = {
  async getOverview() {
    const { data } = await api.get('/api/admin/analytics/overview');
    return data;
  },

  async listProviders({ search = '', status = '', category = '', accountStatus = '', page = 1, limit = 15 } = {}) {
    const params = { page, limit };
    if (search) params.search = search;
    if (status && status !== 'All') params.status = status;
    if (category) params.category = category;
    if (accountStatus) params.accountStatus = accountStatus;
    const { data } = await api.get('/api/admin/providers', { params });
    return data;
  },

  async getProviderDetail(providerId) {
    const { data } = await api.get(`/api/admin/providers/${encodeURIComponent(providerId)}`);
    return data;
  },

  async fetchSecureDocumentBlobUrl(providerId, filename) {
    const response = await api.get(
      `/api/admin/providers/${encodeURIComponent(providerId)}/documents/${encodeURIComponent(filename)}`,
      { responseType: 'blob' }
    );
    const blob = response.data;
    return {
      url: URL.createObjectURL(blob),
      mimeType: blob.type || 'application/octet-stream'
    };
  },

  async approveProvider(providerId) {
    const { data } = await api.post(
      `/api/admin/providers/${encodeURIComponent(providerId)}/approve`,
      {}
    );
    return data;
  },

  async rejectProvider(providerId, reason) {
    const { data } = await api.post(
      `/api/admin/providers/${encodeURIComponent(providerId)}/reject`,
      { reason }
    );
    return data;
  },

  async toggleProviderStatus(providerId, isActive, reason = '') {
    const { data } = await api.patch(
      `/api/admin/providers/${encodeURIComponent(providerId)}/status`,
      { isActive, reason }
    );
    return data;
  },

  async listCustomers({ search = '', accountStatus = '', emailVerified = '', page = 1, limit = 15 } = {}) {
    const params = { page, limit };
    if (search) params.search = search;
    if (accountStatus) params.accountStatus = accountStatus;
    if (emailVerified) params.emailVerified = emailVerified;
    const { data } = await api.get('/api/admin/customers', { params });
    return data;
  },

  async getCustomerDetail(customerId) {
    const { data } = await api.get(`/api/admin/customers/${encodeURIComponent(customerId)}`);
    return data;
  },

  async toggleCustomerStatus(customerId, isActive, reason = '') {
    const { data } = await api.patch(
      `/api/admin/customers/${encodeURIComponent(customerId)}/status`,
      { isActive, reason }
    );
    return data;
  },

  async listBookings({ search = '', status = '', category = '', city = '', page = 1, limit = 15 } = {}) {
    const params = { page, limit };
    if (search) params.search = search;
    if (status && status !== 'All') params.status = status;
    if (category) params.category = category;
    if (city) params.city = city;
    const { data } = await api.get('/api/admin/bookings', { params });
    return data;
  },

  async getBookingDetail(bookingId) {
    const { data } = await api.get(`/api/admin/bookings/${encodeURIComponent(bookingId)}`);
    return data;
  },

  async updateBookingStatus(bookingId, status, note = '') {
    const { data } = await api.patch(
      `/api/admin/bookings/${encodeURIComponent(bookingId)}/status`,
      { status, note }
    );
    return data;
  },

  async cancelBooking(bookingId, reason = '') {
    const { data } = await api.patch(
      `/api/admin/bookings/${encodeURIComponent(bookingId)}/cancel`,
      { reason }
    );
    return data;
  },

  async listCategories() {
    const { data } = await api.get('/api/admin/categories');
    return data.categories || [];
  },

  async createCategory(payload) {
    const { data } = await api.post('/api/admin/categories', payload);
    return data;
  },

  async updateCategory(categoryId, payload) {
    const { data } = await api.patch(
      `/api/admin/categories/${encodeURIComponent(categoryId)}`,
      payload
    );
    return data;
  },

  async deleteCategory(categoryId) {
    const { data } = await api.delete(
      `/api/admin/categories/${encodeURIComponent(categoryId)}`
    );
    return data;
  },

  async listServices({ categoryId = '', search = '' } = {}) {
    const params = {};
    if (categoryId) params.categoryId = categoryId;
    if (search) params.search = search;
    const { data } = await api.get('/api/admin/services', { params });
    return data.services || [];
  },

  async createService(payloadOrFormData) {
    const { data } = await api.post('/api/admin/services', payloadOrFormData);
    return data;
  },

  async updateService(serviceId, payloadOrFormData) {
    const { data } = await api.patch(
      `/api/admin/services/${encodeURIComponent(serviceId)}`,
      payloadOrFormData
    );
    return data;
  },

  async deleteService(serviceId) {
    const { data } = await api.delete(
      `/api/admin/services/${encodeURIComponent(serviceId)}`
    );
    return data;
  },

  async listTransactions({ search = '', status = '', type = '', startDate = '', endDate = '', page = 1, limit = 20 } = {}) {
    const params = { page, limit };
    if (search) params.search = search;
    if (status && status !== 'All') params.status = status;
    if (type && type !== 'All') params.type = type;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    const { data } = await api.get('/api/admin/transactions', { params });
    return data;
  },

  async getReports({ startDate = '', endDate = '', category = '', city = '' } = {}) {
    const params = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (category) params.category = category;
    if (city) params.city = city;
    const { data } = await api.get('/api/admin/reports', { params });
    return data;
  },

  async downloadReportCsv({ type = 'bookings', startDate = '', endDate = '', category = '', city = '' } = {}) {
    const params = { type };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (category) params.category = category;
    if (city) params.city = city;

    const response = await api.get('/api/admin/reports/export', {
      params,
      responseType: 'blob'
    });
    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : `sahulat-${type}-report.csv`;

    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async listNotifications() {
    const { data } = await api.get('/api/admin/notifications');
    return data;
  },

  async markNotificationRead(id) {
    const { data } = await api.patch(
      `/api/admin/notifications/${encodeURIComponent(id)}/read`,
      {}
    );
    return data;
  },

  async markAllNotificationsRead() {
    const { data } = await api.patch('/api/admin/notifications/read-all', {});
    return data;
  },

  async listActivities({ page = 1, limit = 20, action = '' } = {}) {
    const params = { page, limit };
    if (action) params.action = action;
    const { data } = await api.get('/api/admin/activities', { params });
    return data;
  },

  async listReceipts({ search = '', status = '', page = 1, limit = 15 } = {}) {
    const params = { page, limit };
    if (search) params.search = search;
    if (status && status !== 'All') params.status = status;
    const { data } = await api.get('/api/admin/receipts', { params });
    return data;
  },

  async regenerateReceipt(bookingId) {
    const { data } = await api.post(
      `/api/admin/receipts/${encodeURIComponent(bookingId)}/regenerate`,
      {}
    );
    return data;
  },

  async revokeReceipt(bookingId, reason = '') {
    const { data } = await api.post(
      `/api/admin/receipts/${encodeURIComponent(bookingId)}/revoke`,
      { reason }
    );
    return data;
  }
};
