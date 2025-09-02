// API Configuration
import Constants from 'expo-constants';

function deriveHost() {
  try {
    const hostUri = Constants?.expoConfig?.hostUri || Constants?.manifest?.hostUri || Constants?.manifest?.debuggerHost;
    if (hostUri && typeof hostUri === 'string') {
      const host = hostUri.split(':')[0];
      return host;
    }
  } catch (e) {}
  return 'localhost';
}

const ENV_BASE = process.env.EXPO_PUBLIC_API_BASE_URL;
const HOST = deriveHost();
const FALLBACK = `http://${HOST}:5000/api`;

export const API_BASE_URL = ENV_BASE || FALLBACK;

// API Endpoints
export const API_ENDPOINTS = {
  // Authentication
  AUTH: {
    SIGNUP: '/auth/signup',
    LOGIN: '/auth/login',
    PROFILE: '/auth/me',
  },
  
  // Users
  USERS: {
    PROFILE: '/users/profile',
    BUDDIES: '/users/buddies',
    SPORTS: '/users/sports',
    USER_BY_ID: (id) => `/users/${id}`,
  },
  
  // Requests
  REQUESTS: {
    CREATE: '/requests',
    GET_ALL: '/requests',
    UPDATE: (id) => `/requests/${id}`,
    DELETE: (id) => `/requests/${id}`,
  },
  
  // Chat
  CHAT: {
    SEND_MESSAGE: '/chat/message',
    CONVERSATIONS: '/chat/conversations',
    MESSAGES: (chatId) => `/chat/messages/${chatId}`,
    MARK_READ: (messageId) => `/chat/messages/${messageId}/read`,
    DELETE_CHAT: (chatId) => `/chat/conversations/${chatId}`,
  },

  // Events
  EVENTS: {
    CREATE: '/events',
    LIST: '/events',
    JOIN: (id) => `/events/${id}/join`,
    LEAVE: (id) => `/events/${id}/leave`,
    MINE: '/events/mine/all',
  },
};

// HTTP Methods
export const HTTP_METHODS = {
  GET: 'GET',
  POST: 'POST',
  PUT: 'PUT',
  DELETE: 'DELETE',
};

// Request timeout (in milliseconds)
export const REQUEST_TIMEOUT = 10000;

// Pagination defaults
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
};
