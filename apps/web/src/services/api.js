import axios from 'axios';

// Set VITE_API_URL (e.g. https://api.example.com/api) when the API is not on this machine.
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api';

// The login session is an httpOnly cookie set by the API: page JavaScript never
// sees the token. `withCredentials` sends that cookie; the X-Requested-With
// header is required by the API on changes (protection against forged requests
// from other websites).
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  withCredentials: true,
  headers: { 'X-Requested-With': 'skillnova' },
});

// Older versions kept the token in localStorage; remove it.
try {
  localStorage.removeItem('courseconnect_token');
  localStorage.removeItem('courseconnect_user');
} catch { /* storage blocked */ }

/** A readable message for any failed request. */
export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.error) return err.response.data.error;
  if (err?.code === 'ECONNABORTED') return 'The server took too long to answer. Please try again.';
  if (err?.request && !err.response) return 'Cannot reach the server. Check that the API is running.';
  return err?.message || fallback;
}

// Tell the app about failures:
//  - 401 on anything but the auth pages -> the session ended, log out.
//  - other errors -> a toast, unless the request asked to handle it itself ({ silent: true }).
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || '';
    const authPage = /^\/auth\/(login|register|me|session|forgot-password|reset-password|verify-email|logout)/.test(url);
    if (status === 401 && !authPage) {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    } else if (!err.config?.silent) {
      window.dispatchEvent(new CustomEvent('api:error', { detail: errorMessage(err) }));
    }
    return Promise.reject(err);
  },
);

export default api;
