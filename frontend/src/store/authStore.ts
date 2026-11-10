import { create } from 'zustand';
import type { UserResponse } from '@/types';
import { authApi } from '@/api/authApi';

interface AuthState {
  user: UserResponse | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAdmin: () => boolean;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setUser: (user: UserResponse) => void;
  login: (accessToken: string, refreshToken: string) => Promise<UserResponse | null>;
  logout: () => void;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: localStorage.getItem('access_token'),
  refreshToken: localStorage.getItem('refresh_token'),
  isAuthenticated: !!localStorage.getItem('access_token'),
  isLoading: true,

  isAdmin: () => {
    const user = get().user;
    return !!user && (user.role || '').toUpperCase() === 'ADMIN';
  },

  setTokens: (accessToken: string, refreshToken: string) => {
    localStorage.setItem('access_token', accessToken);
    localStorage.setItem('refresh_token', refreshToken);
    set({ accessToken, refreshToken, isAuthenticated: true });
  },

  setUser: (user: UserResponse) => {
    localStorage.setItem('user', JSON.stringify(user));
    set({ user });
  },

  login: async (accessToken: string, refreshToken: string) => {
    localStorage.setItem('access_token', accessToken);
    localStorage.setItem('refresh_token', refreshToken);
    try {
      const user = await authApi.getMe();
      localStorage.setItem('user', JSON.stringify(user));
      set({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isLoading: false,
      });
      return user;
    } catch {
      set({
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isLoading: false,
      });
      return null;
    }
  },

  logout: () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },

  initialize: async () => {
    const token = localStorage.getItem('access_token');
    const userStr = localStorage.getItem('user');

    if (token) {
      if (userStr) {
        try {
          const user = JSON.parse(userStr) as UserResponse;
          set({ user, accessToken: token, isAuthenticated: true, isLoading: false });
        } catch {
          // invalid json
        }
      }

      // Fetch fresh user profile from backend
      try {
        const user = await authApi.getMe();
        localStorage.setItem('user', JSON.stringify(user));
        set({ user, accessToken: token, isAuthenticated: true, isLoading: false });
      } catch {
        set({ isLoading: false });
      }
    } else {
      set({ isLoading: false });
    }
  },
}));
