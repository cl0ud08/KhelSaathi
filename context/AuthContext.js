import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const normalizeUser = (rawUser) => {
  if (!rawUser) return rawUser;
  let normalizedLocation = rawUser.location;
  try {
    if (rawUser.location && typeof rawUser.location === 'object' && rawUser.location.type === 'Point') {
      const [lng, lat] = Array.isArray(rawUser.location.coordinates) ? rawUser.location.coordinates : [0, 0];
      normalizedLocation = `${lat?.toFixed?.(4) ?? lat}, ${lng?.toFixed?.(4) ?? lng}`;
    }
  } catch {}
  return { ...rawUser, location: typeof normalizedLocation === 'string' ? normalizedLocation : (rawUser.address || '') };
};

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check if user is already logged in on app start
  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const storedToken = await AsyncStorage.getItem('authToken');
      const storedUser = await AsyncStorage.getItem('user');

      if (storedToken && storedUser) {
        setToken(storedToken);
        const parsed = JSON.parse(storedUser);
        setUser(normalizeUser(parsed));
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Login failed');
      }

      if (data.status === 'success') {
        const { token: newToken, user: userData } = data.data;
        const normalized = normalizeUser(userData);
        
        // Store in AsyncStorage
        await AsyncStorage.setItem('authToken', newToken);
        await AsyncStorage.setItem('user', JSON.stringify(normalized));
        
        // Update state
        setToken(newToken);
        setUser(normalized);
        setIsAuthenticated(true);
        
        return { success: true, user: normalized };
      } else {
        throw new Error(data.message || 'Login failed');
      }
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const signup = async (userData) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });

      const data = await response.json();

      if (!response.ok) {
        // Prefer first validation error message when available
        const validationMsg = Array.isArray(data?.errors) && data.errors.length > 0 ? data.errors[0]?.msg : null;
        throw new Error(validationMsg || data.message || 'Signup failed');
      }

      if (data.status === 'success') {
        const { token: newToken, user: newUser } = data.data;
        const normalized = normalizeUser(newUser);
        
        // Store in AsyncStorage
        await AsyncStorage.setItem('authToken', newToken);
        await AsyncStorage.setItem('user', JSON.stringify(normalized));
        
        // Update state
        setToken(newToken);
        setUser(normalized);
        setIsAuthenticated(true);
        
        return { success: true, user: normalized };
      } else {
        const validationMsg = Array.isArray(data?.errors) && data.errors.length > 0 ? data.errors[0]?.msg : null;
        throw new Error(validationMsg || data.message || 'Signup failed');
      }
    } catch (error) {
      console.error('Signup error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      // Clear AsyncStorage
      await AsyncStorage.removeItem('authToken');
      await AsyncStorage.removeItem('user');
      
      // Clear state
      setToken(null);
      setUser(null);
      setIsAuthenticated(false);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const updateUser = (updatedUser) => {
    const normalized = normalizeUser(updatedUser);
    setUser(normalized);
    AsyncStorage.setItem('user', JSON.stringify(normalized));
  };

  const getAuthHeaders = () => {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };
  };

  const value = {
    isAuthenticated,
    user,
    token,
    isLoading,
    login,
    signup,
    logout,
    updateUser,
    getAuthHeaders,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
