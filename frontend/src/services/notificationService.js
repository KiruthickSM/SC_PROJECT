import api from './api';

export const notificationService = {
  create: (data) => api.post('/notifications', data),
  notify: (data) => api.post('/notify', data),
  getAll: (params) => api.get('/notifications', { params }),
  getMine: (params) => api.get('/notifications/mine', { params }),
  getById: (id) => api.get(`/notifications/${id}`),
  update: (id, data) => api.put(`/notifications/${id}`, data),
  delete: (id) => api.delete(`/notifications/${id}`),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`),
  markAsUnread: (id) => api.patch(`/notifications/${id}/unread`),
  toggleEmailAlert: (id, enabled) => api.patch(`/notifications/${id}/email-alert`, { enabled }),
  markAllRead: () => api.patch('/notifications/mark-all-read'),
  getUnreadCount: () => api.get('/notifications/unread-count'),
};
