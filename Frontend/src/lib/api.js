const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

const TOKEN_KEY = 'helpyuu.token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token) => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    /* storage unavailable — the session simply won't survive a reload */
  }
};

async function request(path, { body, method = 'GET', ...options } = {}) {
  const token = getToken();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    ...options,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message || `Request to ${path} failed.`);
  }

  return payload;
}

async function requestBlob(path) {
  const token = getToken();

  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      Accept: 'image/*',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Request to ${path} failed.`);
  }

  return response.blob();
}

const query = (params = {}) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ).toString();
  return search ? `?${search}` : '';
};

/**
 * Every frontend → backend call goes through here. The bearer token is attached
 * automatically, so no screen ever has to remember to send it.
 */
export const api = {
  // Auth
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (formData) => request('/auth/register', { method: 'POST', body: formData }),

  // Marketplace
  categories: () => request('/categories'),
  jobs: (params) => request(`/jobs${query(params)}`),
  job: (id) => request(`/jobs/${id}`),
  createJob: (job) => request('/jobs', { method: 'POST', body: job }),

  // Offers
  createOffer: (jobId, offer) => request(`/jobs/${jobId}/offers`, { method: 'POST', body: offer }),
  acceptOffer: (offerId) => request(`/offers/${offerId}/accept`, { method: 'POST' }),

  // Worker
  activeJobs: () => request('/worker/active-jobs'),
  updateWorkerJobStatus: (jobId, status) =>
    request(`/worker/jobs/${jobId}/status`, { method: 'PATCH', body: { status } }),

  // Payments
  payments: () => request('/payments'),
  checkout: (paymentId) => request(`/payments/${paymentId}/checkout`, { method: 'POST' }),
  syncPayment: (paymentId) => request(`/payments/${paymentId}/sync`, { method: 'POST' }),

  // Admin
  ktmVerifications: () => request('/admin/ktm-verifications'),
  ktmPhoto: (userId) => requestBlob(`/admin/ktm-verifications/${userId}/photo`),
  updateKtmStatus: (userId, verificationStatus) =>
    request(`/admin/ktm-verifications/${userId}`, { method: 'PATCH', body: { verification_status: verificationStatus } }),
};
