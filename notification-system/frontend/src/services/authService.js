import api from './api';

export const authService = {
  getProfile: () => api.get('/auth/profile'),
  updateSettings: (data) => api.patch('/auth/settings', data),
  syncPushIdentity: (data) => api.patch('/auth/push-identity', data),
};
