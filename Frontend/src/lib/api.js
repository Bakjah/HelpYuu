const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

async function request(path, { body, ...options } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message || `Request to ${path} failed.`);
  }

  return payload;
}

const query = (params = {}) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ).toString();
  return search ? `?${search}` : '';
};

export const api = {
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  categories: () => request('/categories'),
  jobs: (params) => request(`/jobs${query(params)}`),
  job: (id) => request(`/jobs/${id}`),
  createOffer: (jobId, offer) => request(`/jobs/${jobId}/offers`, { method: 'POST', body: offer }),
};
