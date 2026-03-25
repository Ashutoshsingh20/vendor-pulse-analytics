const API_BASE = 'http://localhost:5000/api';

async function request(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export const api = {
  getVendors: () => request('/vendors'),
  getSpendTrend: () => request('/analytics/spend-trend'),
  getSpendAnalytics: () => request('/analytics/spend-analytics'),
  getRiskDistribution: () => request('/analytics/risk-distribution'),
  getContractStatus: () => request('/analytics/contract-status'),
  getForecast: () => request('/analytics/spend-forecast'),
  getNotifications: () => request('/notifications?userId=1'),
};
