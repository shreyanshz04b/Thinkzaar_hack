import { create } from 'zustand';

const useAuthStore = create((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isLoading: false,
  error: null,

  setAuth: (user, accessToken, refreshToken) =>
    set({ user, accessToken, refreshToken, error: null }),

  clearAuth: () =>
    set({ user: null, accessToken: null, refreshToken: null }),

  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        set({ error: json.message || 'Login failed', isLoading: false });
        return { success: false, error: json.message };
      }
      const { user, accessToken, refreshToken } = json.data;
      set({ user, accessToken, refreshToken, isLoading: false, error: null });
      if (typeof window !== 'undefined') {
        localStorage.setItem('refreshToken', refreshToken);
      }
      return { success: true };
    } catch (err) {
      set({ error: 'Network error', isLoading: false });
      return { success: false, error: 'Network error' };
    }
  },

  register: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        set({ error: json.message || 'Registration failed', isLoading: false });
        return { success: false, error: json.message, errors: json.errors };
      }
      const { user, accessToken, refreshToken } = json.data;
      set({ user, accessToken, refreshToken, isLoading: false, error: null });
      if (typeof window !== 'undefined') {
        localStorage.setItem('refreshToken', refreshToken);
      }
      return { success: true };
    } catch (err) {
      set({ error: 'Network error', isLoading: false });
      return { success: false, error: 'Network error' };
    }
  },

  logout: async () => {
    const { refreshToken } = get();
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {}
    if (typeof window !== 'undefined') {
      localStorage.removeItem('refreshToken');
    }
    set({ user: null, accessToken: null, refreshToken: null });
  },

  refreshAccessToken: async () => {
    const storedRefresh =
      get().refreshToken ||
      (typeof window !== 'undefined' ? localStorage.getItem('refreshToken') : null);
    if (!storedRefresh) return false;

    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: storedRefresh }),
      });
      if (!res.ok) {
        set({ user: null, accessToken: null, refreshToken: null });
        return false;
      }
      const json = await res.json();
      const { accessToken, refreshToken } = json.data;
      set({ accessToken, refreshToken });
      if (typeof window !== 'undefined') {
        localStorage.setItem('refreshToken', refreshToken);
      }
      return true;
    } catch {
      return false;
    }
  },
}));

export default useAuthStore;
