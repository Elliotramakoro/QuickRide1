// src/config/api.js
import axios from 'axios';

// Backend API URL - change this when you deploy
const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Create axios instance with default config
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests automatically
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle response errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';

    // Avoid auto-redirect for public auth routes (login, 2FA, verify-email, etc.)
    // Some auth endpoints return 401 for invalid codes during login flows —
    // we don't want those to trigger a global redirect back to /login.
    const isAuthRoute = requestUrl.startsWith('/auth/') || requestUrl.includes('/auth/');

    if (status === 401 && !isAuthRoute) {
      // Token expired or invalid for protected routes => force logout
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('sessionExpiry'); // ✅ ADD: Clear session expiry
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

// =========================
// AUTH API
// =========================
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  verifyEmail: (data) => api.post('/auth/verify-email', data),
  resendVerification: (data) => api.post('/auth/resend-verification', data),
  verifyRecaptcha: (token) => api.post('/auth/verify-recaptcha', { token }),
  
  // ✅ UPDATED: 2FA Email System
  enable2FA: () => api.post('/auth/enable-2fa'),
  verify2FA: (token) => api.post('/auth/verify-2fa', { token }),
  disable2FA: (token) => api.post('/auth/disable-2fa', { token }),
  
  // ✅ FIXED: 2FA Email Endpoints - NOW CORRECT!
  send2FACode: (email) => api.post('/auth/2fa/send-code', { email }),
  verify2FAEmail: (code, email) => api.post('/auth/2fa/verify-email', { code, email }),
  checkSession: () => api.get('/auth/check-session'),
  
  logout: () => api.post('/auth/logout'),
  verifyToken: () => api.get('/auth/verify'),

  // ✅ PASSWORD RESET ENDPOINTS
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  verifyResetToken: (token) => api.post('/auth/verify-reset-token', { token }),
};

// =========================
// USER API
// =========================
export const userAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
  changePassword: (data) => api.put('/users/change-password', data),

  // ✅ ADD: Session management
  getSessionStatus: () => api.get('/users/session-status'),
  refreshSession: () => api.post('/users/refresh-session'),

  // ✅ ADD: Account deletion
  deleteAccount: (data) => api.delete('/users/account', { data }),
};

// =========================
// RIDE API
// =========================
export const rideAPI = {
  createRide: (data) => api.post('/rides/create', data),
  getRides: () => api.get('/rides'),
  getRideById: (id) => api.get(`/rides/${id}`),
  updateRideStatus: (id, status) => api.put(`/rides/${id}/status`, { status }),
};

// =========================
// DRIVER API
// =========================
export const driverAPI = {
  // Generic methods for analytics and other endpoints
  get: (endpoint, config) => api.get(endpoint, config),
  post: (endpoint, data, config) => api.post(endpoint, data, config),
  put: (endpoint, data, config) => api.put(endpoint, data, config),
  delete: (endpoint, config) => api.delete(endpoint, config),

  // Vehicle registration
  registerVehicle: (data) => api.post('/drivers/register-vehicle', data),

  // Driver profile
  getDriverProfile: () => api.get('/drivers/profile'),
  updateDriverProfile: (data) => api.put('/drivers/profile', data),
  getDocumentStatus: () => api.get('/drivers/document-status'),

  // Documents
  uploadDocument: (formData) => api.post('/drivers/upload-document', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),

  // Earnings & Payouts
  getEarnings: (params) => api.get('/drivers/earnings', { params }),
  getStats: () => api.get('/drivers/stats'),
  getRideHistory: (params) => api.get('/drivers/history', { params }),
  requestPayout: (data) => api.post('/drivers/payout-request', data),
  getWalletTransactions: () => api.get('/payments/wallet/transactions'),

  // Availability
  updateAvailability: (data) => api.put('/drivers/availability', data),
  updateLocation: (data) => api.put('/drivers/location', data),

  // Rides
  getActiveRide: () => api.get('/drivers/active-ride'),
  getAvailableRides: (params) => api.get('/rides/available', { params }),
  acceptRide: (rideId) => api.put(`/rides/${rideId}/accept`),
  updateRideStatus: (rideId, data) => api.put(`/rides/${rideId}/status`, data)
};

// =========================
// FILE API
// =========================
export const fileAPI = {
  uploadProfileImage: (formData) => api.post('/users/upload-profile-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
};

// =========================
// PASSWORD UTILITIES
// =========================
export const passwordUtils = {
  validatePassword: (password) => {
    const requirements = {
      minLength: password.length >= 8,
      hasUpperCase: /[A-Z]/.test(password),
      hasLowerCase: /[a-z]/.test(password),
      hasNumbers: /\d/.test(password),
      hasSpecialChar: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
    };

    const isValid = Object.values(requirements).every(Boolean);
    const strength = Object.values(requirements).filter(Boolean).length;

    return {
      isValid,
      strength,
      requirements,
    };
  },

  getPasswordStrengthText: (strength) => {
    if (strength <= 2) return { text: 'Weak', color: 'danger' };
    if (strength <= 4) return { text: 'Medium', color: 'warning' };
    return { text: 'Strong', color: 'success' };
  },
};

// =========================
// TOKEN & SESSION UTILITIES
// =========================
export const tokenUtils = {
  hasValidToken: () => {
    const token = localStorage.getItem('token');
    const sessionExpiry = localStorage.getItem('sessionExpiry');
    
    if (!token) return false;

    try {
      // ✅ ADD: Check session expiry first
      if (sessionExpiry) {
        const expiryTime = parseInt(sessionExpiry, 10);
        if (Date.now() > expiryTime) {
          tokenUtils.clearAuth();
          return false;
        }
      }

      const parts = token.split('.');
      if (parts.length !== 3) return false;

      const payload = JSON.parse(atob(parts[1]));
      const currentTime = Date.now() / 1000;

      if (payload.exp && payload.exp < currentTime) {
        tokenUtils.clearAuth();
        return false;
      }

      return true;
    } catch (error) {
      console.error('Token validation error:', error);
      tokenUtils.clearAuth();
      return false;
    }
  },

  getCurrentUser: () => {
    try {
      const user = localStorage.getItem('user');
      return user ? JSON.parse(user) : null;
    } catch (error) {
      console.error('Error getting current user:', error);
      return null;
    }
  },

  clearAuth: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('sessionExpiry'); // ✅ ADD: Clear session
  },

  setAuth: (token, user, sessionExpiry = null) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    
    // ✅ ADD: Store session expiry if provided
    if (sessionExpiry) {
      localStorage.setItem('sessionExpiry', sessionExpiry.toString());
    }
  },

  // ✅ NEW: Session management utilities
  getSessionExpiry: () => {
    const expiry = localStorage.getItem('sessionExpiry');
    return expiry ? parseInt(expiry, 10) : null;
  },

  isSessionValid: () => {
    const expiry = localStorage.getItem('sessionExpiry');
    if (!expiry) return false;
    const expiryTime = parseInt(expiry, 10);
    return Date.now() < expiryTime;
  },

  getRemainingSessionTime: () => {
    const expiry = localStorage.getItem('sessionExpiry');
    if (!expiry) return 0;
    const expiryTime = parseInt(expiry, 10);
    return Math.max(0, expiryTime - Date.now());
  },

  // ✅ NEW: Format remaining time for display
  formatRemainingTime: () => {
    const expiry = localStorage.getItem('sessionExpiry');
    if (!expiry) return 'No session';
    const expiryTime = parseInt(expiry, 10);
    const remaining = Math.max(0, expiryTime - Date.now());
    
    if (remaining <= 0) return 'Session expired';
    
    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m remaining`;
    }
    return `${minutes}m remaining`;
  }
};

// =========================
// SESSION MANAGEMENT
// =========================
export const sessionManager = {
  // ✅ NEW: Check if session needs refresh
  shouldRefreshSession: () => {
    const remaining = tokenUtils.getRemainingSessionTime();
    // Refresh if less than 1 hour remaining
    return remaining > 0 && remaining < (60 * 60 * 1000);
  },

  // ✅ NEW: Auto-refresh session
  refreshSessionIfNeeded: async () => {
    const remaining = tokenUtils.getRemainingSessionTime();
    // Refresh if less than 1 hour remaining
    if (remaining > 0 && remaining < (60 * 60 * 1000)) {
      try {
        const response = await authAPI.checkSession();
        if (response.data.success && response.data.sessionExpiry) {
          localStorage.setItem('sessionExpiry', response.data.sessionExpiry.toString());
          console.log('✅ Session refreshed');
          return true;
        }
      } catch (error) {
        console.error('Session refresh failed:', error);
        return false;
      }
    }
    return true;
  },

  // ✅ NEW: Initialize session monitoring
  initSessionMonitor: () => {
    // Check session every 5 minutes
    const refreshInterval = setInterval(async () => {
      const remaining = tokenUtils.getRemainingSessionTime();
      if (remaining > 0 && remaining < (60 * 60 * 1000)) {
        try {
          const response = await authAPI.checkSession();
          if (response.data.success && response.data.sessionExpiry) {
            localStorage.setItem('sessionExpiry', response.data.sessionExpiry.toString());
            console.log('✅ Session refreshed');
          }
        } catch (error) {
          console.error('Session refresh failed:', error);
        }
      }
    }, 5 * 60 * 1000);

    // Check session on tab focus
    window.addEventListener('focus', async () => {
      const remaining = tokenUtils.getRemainingSessionTime();
      if (remaining > 0 && remaining < (60 * 60 * 1000)) {
        try {
          const response = await authAPI.checkSession();
          if (response.data.success && response.data.sessionExpiry) {
            localStorage.setItem('sessionExpiry', response.data.sessionExpiry.toString());
            console.log('✅ Session refreshed');
          }
        } catch (error) {
          console.error('Session refresh failed:', error);
        }
      }
    });
  },

  /**
   * Chatbot functionality
   */
  sendChatMessage: async (message, conversationHistory = []) => {
    try {
      const res = await driverAPI.post('/ai/chat', { message, conversationHistory });
      return res.data;
    } catch (err) {
      console.warn('Chat API failed – using mock', err);
      return {
        success: true,
        response: {
          message: "I'm experiencing connectivity issues. Please check your internet connection and try again.",
          confidence: 0,
          intent: 'error',
          entities: [],
          timestamp: new Date(),
          contextAware: false
        }
      };
    }
  },

  getChatTopics: async () => {
    try {
      const res = await driverAPI.get('/ai/chat/topics');
      return res.data;
    } catch (err) {
      console.warn('Chat topics API failed – using mock', err);
      return {
        success: true,
        topics: ['Ride booking', 'Payment help', 'Safety features', 'App features'],
        userType: 'rider',
        suggestions: ['Ride booking', 'Payment help', 'Safety features']
      };
    }
  },

  submitChatFeedback: async (messageId, rating, feedback) => {
    try {
      const res = await driverAPI.post('/ai/chat/feedback', { messageId, rating, feedback });
      return res.data;
    } catch (err) {
      console.warn('Chat feedback API failed', err);
      return { success: false, message: 'Feedback submission failed' };
    }
  }
};

export default api;