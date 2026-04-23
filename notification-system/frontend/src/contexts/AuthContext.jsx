import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const token = localStorage.getItem('token');
      const savedUser = localStorage.getItem('user');
      if (token && savedUser) {
        setUser(JSON.parse(savedUser));
        api.defaults.headers.common.Authorization = `Bearer ${token}`;
      }
    } catch (err) {
      console.error('Error loading auth from localStorage:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function syncPushIdentity() {
      if (!user?._id) return;

      try {
        await authService.syncPushIdentity({
          oneSignalExternalId: user._id,
        });
      } catch (error) {
        if (!cancelled) {
          console.error('Push identity sync failed:', error);
        }
      }
    }

    try {
      if (user && typeof window !== 'undefined' && window.AndroidBridge?.setUserContext) {
        window.AndroidBridge.setUserContext(JSON.stringify({
          userId: user._id,
          role: user.role,
          email: user.email,
          token: localStorage.getItem('token'),
          notificationPreferences: user.notificationPreferences || {},
        }));
      } else if (!user && typeof window !== 'undefined' && window.AndroidBridge?.clearUserContext) {
        window.AndroidBridge.clearUserContext();
      }
    } catch (error) {
      console.error('Android bridge sync failed:', error);
    }

    syncPushIdentity();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { user: userData, token } = res.data.data;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    setUser(userData);
    return userData;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    const { user: userData, token } = res.data.data;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    delete api.defaults.headers.common.Authorization;
    setUser(null);
  };

  const refreshUser = async () => {
    const res = await authService.getProfile();
    const nextUser = res.data.data;
    localStorage.setItem('user', JSON.stringify(nextUser));
    setUser(nextUser);
    return nextUser;
  };

  const updateSettings = async (payload) => {
    const res = await authService.updateSettings(payload);
    const nextUser = res.data.data;
    localStorage.setItem('user', JSON.stringify(nextUser));
    setUser(nextUser);
    return nextUser;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, updateSettings }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
