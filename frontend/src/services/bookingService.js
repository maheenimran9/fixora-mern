import { api } from './api';

export const bookingService = {
  async listServices() {
    const { data } = await api.get('/api/services');
    return data.services || [];
  },

  async listCatalogData() {
    const { data } = await api.get('/api/services');
    return {
      services: data.services || [],
      categories: data.categories || []
    };
  },

  async listVerifiedProviders({ category = '', city = '' } = {}) {
    const params = {};
    if (category) params.category = category;
    if (city) params.city = city;
    const { data } = await api.get('/api/providers/verified', { params });
    return data.providers || [];
  },

  async createBooking(payload) {
    const { data } = await api.post('/api/bookings', payload);
    return data;
  },

  async listMyBookings() {
    const { data } = await api.get('/api/bookings/my');
    return data.bookings || [];
  },

  async getBooking(idOrTrackingId) {
    const { data } = await api.get(`/api/bookings/${encodeURIComponent(idOrTrackingId)}`);
    return data.booking;
  },

  async acceptBooking(bookingId) {
    const { data } = await api.patch(
      `/api/bookings/${encodeURIComponent(bookingId)}/accept`,
      {}
    );
    return data;
  },

  async rejectBooking(bookingId, reason) {
    const { data } = await api.patch(
      `/api/bookings/${encodeURIComponent(bookingId)}/reject`,
      { reason }
    );
    return data;
  },

  async updateBookingStatus(bookingId, status, note = '') {
    const { data } = await api.patch(
      `/api/bookings/${encodeURIComponent(bookingId)}/status`,
      { status, note }
    );
    return data;
  },

  async cancelBooking(bookingId, reason = '') {
    const { data } = await api.patch(
      `/api/bookings/${encodeURIComponent(bookingId)}/cancel`,
      { reason }
    );
    return data;
  },

  async listNotifications() {
    const { data } = await api.get('/api/notifications');
    return data.notifications || [];
  },

  async markNotificationRead(notificationId) {
    const { data } = await api.patch(
      `/api/notifications/${encodeURIComponent(notificationId)}/read`,
      {}
    );
    return data.notification;
  },

  async markAllNotificationsRead() {
    const { data } = await api.patch('/api/notifications/read-all', {});
    return data;
  },

  async getBookingReceipt(bookingId) {
    const { data } = await api.get(
      `/api/bookings/${encodeURIComponent(bookingId)}/receipt`
    );
    return data;
  },

  async listMyReceipts() {
    const { data } = await api.get('/api/bookings/my-receipts');
    return data.receipts || [];
  },

  async downloadBookingReceipt(bookingId, format = 'svg') {
    const response = await api.get(
      `/api/bookings/${encodeURIComponent(bookingId)}/receipt/download`,
      {
        params: { format },
        responseType: 'blob'
      }
    );
    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : `sahulat-receipt.${format}`;
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async getPublicTracking(token) {
    const { data } = await api.get(`/api/public/track/${encodeURIComponent(token)}`);
    return data.tracking;
  },

  async getMyWallet({ search = '', status = '', page = 1, limit = 25 } = {}) {
    const params = { page, limit };
    if (search) params.search = search;
    if (status && status !== 'All') params.status = status;
    const { data } = await api.get('/api/wallet/my', { params });
    return data;
  },

  async topUpWallet(amount) {
    const { data } = await api.post('/api/wallet/topup', { amount });
    return data;
  }
};
