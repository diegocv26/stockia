import { api } from './client.js';

export const ratesApi = {
  current: () => api.get('/rates/current').then((r) => r.data), // { rate, mode, manualRate, autoRate }
  history: (params) => api.get('/rates/history', { params }).then((r) => r.data), // { rates, pagination } (admin)
  saveSettings: (body) => api.put('/rates/settings', body).then((r) => r.data), // { mode, manualRate? } (admin)
  refresh: () => api.post('/rates/refresh').then((r) => r.data), // overview + refreshed (admin)
};
