import api from './api';

export const emailService = {
  getLogs: (params) => api.get('/emails/logs', { params }),
  retryFailed: () => api.post('/emails/retry-failed'),
};
