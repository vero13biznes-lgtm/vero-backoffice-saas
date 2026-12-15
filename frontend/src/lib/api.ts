import axios from 'axios';

const api = axios.create({
  baseURL: '/api/backend',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  // Można dodać token auth tutaj
  return config;
});

export default api;

export const orgApi = {
  create: (data: { name: string; owner_email: string; owner_password: string }) =>
    api.post('/organizations', data),
  connectEmail: (orgId: string, data: { provider: string; email: string; password: string }) =>
    api.post(`/organizations/${orgId}/email-connection`, data),
  syncEmails: (orgId: string) => api.post(`/organizations/${orgId}/sync-emails`),
  getTasks: (orgId: string, status?: string) =>
    api.get(`/organizations/${orgId}/tasks`, { params: { status_filter: status } }),
  taskAction: (taskId: string, action: string, reply_text?: string) =>
    api.post(`/tasks/${taskId}/action`, { action, reply_text }),
  getStats: (orgId: string) => api.get(`/organizations/${orgId}/stats`),
};

export const billingApi = {
  checkout: (data: { org_id: string; plan: string; success_url: string; cancel_url: string }) =>
    api.post('/billing/checkout', data),
  portal: (data: { org_id: string; return_url: string }) =>
    api.post('/billing/portal', data),
};

export const settingsApi = {
  listRules: (orgId: string) => api.get(`/organizations/${orgId}/automation-rules`),
  createRule: (orgId: string, data: { name: string; trigger_type: string; prompt_config: string }) =>
    api.post(`/organizations/${orgId}/automation-rules`, data),
  updateRule: (ruleId: string, data: any) => api.patch(`/automation-rules/${ruleId}`, data),
  deleteRule: (ruleId: string) => api.delete(`/automation-rules/${ruleId}`),
};

export const ksefApi = {
  verifyVat: (nip: string) => api.post('/ksef/verify-vat', { nip }),
  getInvoices: (orgId: string) => api.get('/ksef/invoices', { params: { org_id: orgId } }),
  syncInvoices: (orgId: string) => api.post('/ksef/sync-invoices', { org_id: orgId }),
};
