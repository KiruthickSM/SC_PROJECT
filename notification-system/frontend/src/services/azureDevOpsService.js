import api from './api';

export const azureDevOpsService = {
  saveConfig: (data) => api.post('/azure-devops/config', data),
  getConfig: () => api.get('/azure-devops/config'),
  getConnectivity: () => api.get('/azure-devops/connectivity'),
  testConnection: () => api.post('/azure-devops/test-connection'),
  getBuilds: () => api.get('/azure-devops/builds'),
  getWorkItems: (params) => api.get('/azure-devops/work-items', { params }),
  getPullRequests: (params) => api.get('/azure-devops/pull-requests', { params }),
  syncNow: () => api.post('/azure-devops/sync'),
};
