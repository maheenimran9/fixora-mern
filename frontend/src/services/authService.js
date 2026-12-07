import {
  api,
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  refreshSession
} from './api';

export { getAccessToken, setAccessToken, clearAccessToken, refreshSession };

export const authService = {
  async getAdminBootstrapStatus() {
    const { data } = await api.get('/api/auth/admin-bootstrap-status');
    return data;
  },

  async bootstrapAdmin(payload) {
    const { data } = await api.post('/api/auth/admin-bootstrap', payload);
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  async registerAdminWithInvite(payload) {
    const { data } = await api.post('/api/auth/register/admin', payload);
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  async registerCustomer(payload) {
    const { data } = await api.post('/api/auth/register/customer', payload);
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  async registerProvider(payloadOrFormData) {
    const { data } = await api.post('/api/auth/register/provider', payloadOrFormData);
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  async verifyEmail(payload) {
    const { data } = await api.post('/api/auth/verify-email', payload);
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  async resendVerification(payload) {
    const { data } = await api.post('/api/auth/resend-verification', payload);
    return data;
  },

  async login(payload) {
    const { data } = await api.post('/api/auth/login', payload);
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  async forgotPassword(payload) {
    const { data } = await api.post('/api/auth/forgot-password', payload);
    return data;
  },

  async resetPassword(payload) {
    const { data } = await api.post('/api/auth/reset-password', payload);
    return data;
  },

  async logout() {
    try {
      await api.post('/api/auth/logout');
    } finally {
      clearAccessToken();
    }
  },

  async getMe() {
    const { data } = await api.get('/api/auth/me');
    return data;
  },

  async getProviderStatus() {
    const { data } = await api.get('/api/auth/provider-status');
    return data;
  },

  async submitProviderVerification(formData) {
    const { data } = await api.post('/api/auth/provider/verification', formData);
    return data;
  },

  async uploadAvatar(file) {
    const formData = new FormData();
    formData.append('avatar', file);
    const { data } = await api.post('/api/auth/avatar', formData);
    return data;
  },

  async getProviderBookings() {
    const { data } = await api.get('/api/provider/bookings');
    return data;
  },

  async getRoleOverview(role) {
    const endpointMap = {
      Customer: '/api/customer/overview',
      Provider: '/api/provider/overview',
      Admin: '/api/admin/overview'
    };
    const endpoint = endpointMap[role];
    if (!endpoint) {
      throw new Error('Unknown user role.');
    }
    const { data } = await api.get(endpoint);
    return data;
  },

  async adminListProviders(status) {
    const query =
      status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
    const { data } = await api.get(`/api/admin/providers${query}`);
    return data;
  },

  async adminApproveProvider(providerId) {
    const { data } = await api.post(
      `/api/admin/providers/${encodeURIComponent(providerId)}/approve`,
      {}
    );
    return data;
  },

  async adminRejectProvider(providerId, reason) {
    const { data } = await api.post(
      `/api/admin/providers/${encodeURIComponent(providerId)}/reject`,
      { reason }
    );
    return data;
  },

  async updateProfile(payload) {
    const { data } = await api.patch('/api/auth/profile', payload);
    return data;
  },

  async changePassword(payload) {
    const { data } = await api.post('/api/auth/change-password', payload);
    return data;
  },

  async testEndpointAccess(endpoint) {
    const { data } = await api.get(endpoint);
    return data;
  }
};
