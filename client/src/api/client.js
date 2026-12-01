// import { supabase } from '../supabase/client';

// const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// export const apiClient = async (endpoint, options = {}) => {
//   const { data: { session } } = await supabase.auth.getSession();
//   const token = session?.access_token;

//   if (!token) {
//     throw new Error('Authentication failed: No active session. Please log in.');
//   }

//   const headers = {
//     'Content-Type': 'application/json',
//     'Authorization': `Bearer ${token}`,
//     ...options.headers,
//   };

//   let body = options.body;
//   if (body && typeof body === 'object') {
//     body = JSON.stringify(body);
//   }

//   const response = await fetch(`${API_BASE_URL}${endpoint}`, {
//     ...options,
//     headers,
//     body,
//   });

//   const text = await response.text();
//   let result;
//   try {
//     result = text ? JSON.parse(text) : {};
//   } catch {
//     result = { message: text };
//   }

//   if (!response.ok) {
//     throw new Error(result.message || result.error || `HTTP ${response.status}: Request failed`);
//   }

//   return result;
// };

// // Inside client/src/api/client.js
// const pendingRequests = new Map();

// export const cachedGet = async (url, options = {}) => {
//   const cacheKey = url;

//   if (pendingRequests.has(cacheKey)) {
//     return pendingRequests.get(cacheKey);
//   }

//   const requestPromise = apiClient(url, { ...options, method: 'GET' })
//     .then((res) => {
//       setTimeout(() => pendingRequests.delete(cacheKey), 2000);
//       return res;
//     })
//     .catch((err) => {
//       pendingRequests.delete(cacheKey);
//       throw err;
//     });

//   pendingRequests.set(cacheKey, requestPromise);
//   return requestPromise;
// };

// export const api = {
//   // Properties
//   getProperties: () => apiClient('/properties'),
//   createProperty: (payload) =>
//     apiClient('/properties', {
//       method: 'POST',
//       body: payload,
//     }),
//   updateProperty: (id, payload) =>
//     apiClient(`/properties/${id}`, {
//       method: 'PUT',
//       body: payload,
//     }),
//   deleteProperty: (id) =>
//     apiClient(`/properties/${id}`, {
//       method: 'DELETE',
//     }),

//   // Rooms
//   getRoomById: (id) => apiClient(`/rooms/${id}`),
//   createRoom: (payload) =>
//     apiClient('/rooms', {
//       method: 'POST',
//       body: payload,
//     }),
//   updateRoom: (id, payload) =>
//     apiClient(`/rooms/${id}`, {
//       method: 'PUT',
//       body: payload,
//     }),
//   deleteRoom: (id) =>
//     apiClient(`/rooms/${id}`, {
//       method: 'DELETE',
//     }),

//   // Tenancies
//   requestTenancyLink: (inviteCode) =>
//     apiClient('/tenancies/request-link', { 
//       method: 'POST', 
//       body: { invite_code: inviteCode } 
//     }),
//   getTenantRequests: () => 
//     apiClient('/tenancies/my-requests'),
//   cancelTenantRequest: (id) => 
//     apiClient(`/tenancies/cancel-request/${id}`, { 
//       method: 'DELETE' 
//     }),
//   getTenantActiveRentals: () =>
//     apiClient('/tenancies/my-rentals'),
//   getOwnerPendingRequests: () => 
//     apiClient('/tenancies/pending-requests'),
//   acceptTenancyRequest: (id) => 
//     apiClient(`/tenancies/${id}/accept`, { 
//       method: 'POST' 
//     }),
//   declineTenancyRequest: (id) => 
//     apiClient(`/tenancies/${id}/decline`, { 
//       method: 'POST' 
//     }),

//   // Receipts
//   getReceipts: (page = 1, limit = 50) =>
//     apiClient(`/receipts?page=${page}&limit=${limit}`),
//   generateReceipt: (billData) =>
//     apiClient('/receipts/generate', {
//       method: 'POST',
//       body: billData,
//     }),
//   updateReceiptStatus: (id, status) =>
//     apiClient(`/receipts/${id}/status`, {
//       method: 'PATCH',
//       body: { status },
//     }),
//   updateReceipt: (id, billData) =>
//     apiClient(`/receipts/${id}`, {
//       method: 'PUT',
//       body: billData,
//     }),
//   deleteReceipt: (id) =>
//     apiClient(`/receipts/${id}`, {
//       method: 'DELETE',
//     }),
// };

// export default api;


import { supabase } from '../supabase/client';
import { useAuthStore } from '../supabase/store/AuthStore.js';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Tracks active in-flight GET promises to prevent duplicate concurrent network calls
const inflightGetRequests = new Map();

// Short-TTL memory cache (15s) to make tab/sidebar navigation instant while staying fresh
const responseCache = new Map();
const CACHE_TTL_MS = 15000;

/**
 * Clears cached GET responses matching a route prefix whenever data is mutated
 */
export const invalidateClientCache = (prefix = '') => {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
};

/**
 * Resolves the JWT synchronously from Zustand first, avoiding parallel getSession() lock contention
 */
const resolveAccessToken = async () => {
  const storeToken = useAuthStore.getState()?.session?.access_token;
  if (storeToken) return storeToken;

  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || null;
};

export const apiClient = async (endpoint, options = {}) => {
  const method = (options.method || 'GET').toUpperCase();
  const isGet = method === 'GET' && !options.skipCache;

  // 1. Return fresh cached response if available (within 15s TTL)
  if (isGet && responseCache.has(endpoint)) {
    const cached = responseCache.get(endpoint);
    if (Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }
    responseCache.delete(endpoint);
  }

  // 2. Deduplicate identical concurrent GET requests in flight
  if (isGet && inflightGetRequests.has(endpoint)) {
    return inflightGetRequests.get(endpoint);
  }

  const executeRequest = async () => {
    const token = await resolveAccessToken();

    if (!token) {
      throw new Error('Authentication failed: No active session. Please log in.');
    }

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options.headers,
    };

    let body = options.body;
    if (body && typeof body === 'object' && !(body instanceof FormData)) {
      body = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      method,
      headers,
      body,
    });

    const text = await response.text();
    let result;
    try {
      result = text ? JSON.parse(text) : {};
    } catch {
      result = { message: text };
    }

    if (!response.ok) {
      throw new Error(result.message || result.error || `HTTP ${response.status}: Request failed`);
    }

    // Store successful GET response in short-TTL memory cache
    if (isGet) {
      responseCache.set(endpoint, { data: result, timestamp: Date.now() });
    }

    // Automatically invalidate relevant client cache entries on mutations
    if (method !== 'GET') {
      const resourceBase = `/${endpoint.split('/').filter(Boolean)[0] || ''}`;
      invalidateClientCache(resourceBase);
      // Cross-invalidate properties/tenancies/receipts when linked state changes
      if (resourceBase === '/rooms' || resourceBase === '/tenancies') {
        invalidateClientCache('/properties');
      }
      if (resourceBase === '/payments') {
        invalidateClientCache('/receipts');
      }
    }

    return result;
  };

  if (isGet) {
    const promise = executeRequest().finally(() => {
      inflightGetRequests.delete(endpoint);
    });
    inflightGetRequests.set(endpoint, promise);
    return promise;
  }

  return executeRequest();
};

export const api = {
  // Properties
  getProperties: () => apiClient('/properties'),
  createProperty: (payload) =>
    apiClient('/properties', {
      method: 'POST',
      body: payload,
    }),
  updateProperty: (id, payload) =>
    apiClient(`/properties/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  deleteProperty: (id) =>
    apiClient(`/properties/${id}`, {
      method: 'DELETE',
    }),

  // Rooms
  getRoomById: (id) => apiClient(`/rooms/${id}`),
  createRoom: (payload) =>
    apiClient('/rooms', {
      method: 'POST',
      body: payload,
    }),
  updateRoom: (id, payload) =>
    apiClient(`/rooms/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  deleteRoom: (id) =>
    apiClient(`/rooms/${id}`, {
      method: 'DELETE',
    }),

  // Tenancies
  requestTenancyLink: (inviteCode) =>
    apiClient('/tenancies/request-link', {
      method: 'POST',
      body: { invite_code: inviteCode },
    }),
  getTenantRequests: () =>
    apiClient('/tenancies/my-requests'),
  cancelTenantRequest: (id) =>
    apiClient(`/tenancies/cancel-request/${id}`, {
      method: 'DELETE',
    }),
  getTenantActiveRentals: () =>
    apiClient('/tenancies/my-rentals'),
  getOwnerPendingRequests: () =>
    apiClient('/tenancies/pending-requests'),
  acceptTenancyRequest: (id) =>
    apiClient(`/tenancies/${id}/accept`, {
      method: 'POST',
    }),
  declineTenancyRequest: (id) =>
    apiClient(`/tenancies/${id}/decline`, {
      method: 'POST',
    }),

  // Receipts
  getReceipts: (page = 1, limit = 50) =>
    apiClient(`/receipts?page=${page}&limit=${limit}`),
  generateReceipt: (billData) =>
    apiClient('/receipts/generate', {
      method: 'POST',
      body: billData,
    }),
  updateReceiptStatus: (id, status) =>
    apiClient(`/receipts/${id}/status`, {
      method: 'PATCH',
      body: { status },
    }),
  updateReceipt: (id, billData) =>
    apiClient(`/receipts/${id}`, {
      method: 'PUT',
      body: billData,
    }),
  deleteReceipt: (id) =>
    apiClient(`/receipts/${id}`, {
      method: 'DELETE',
    }),
};

export default api;