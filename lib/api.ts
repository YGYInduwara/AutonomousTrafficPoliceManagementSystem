import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Create axios instance with auth interceptor
const api = axios.create({
  baseURL: `${API_URL}/api`,
});

// Add token to all requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth API calls
export const authApi = {
  register: async (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    nic?: string;
  }) => {
    return api.post('/auth/register', data);
  },

  login: async (email: string, password: string) => {
    return api.post('/auth/login', { email, password });
  },

  getMe: async () => {
    return api.get('/auth/me');
  },
};

// Police API calls
export const policeApi = {
  create: async (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    return api.post('/police/create', data);
  },
};

// Helper functions for auth management
export const setupAuth = (token: string, user: any) => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
};

export const clearAuth = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

export const getAuthToken = (): string | null => {
  return localStorage.getItem('token');
};

export const getUser = (): any | null => {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
};

export const isAuthenticated = (): boolean => {
  return !!getAuthToken() && !!getUser();
};

export const isAuthorized = (requiredRole: string | string[]): boolean => {
  const user = getUser();
  if (!user) return false;

  if (Array.isArray(requiredRole)) {
    return requiredRole.includes(user.role);
  }

  return user.role === requiredRole;
};

export default api;
