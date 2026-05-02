import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authAPI } from '../services/api';

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      register: async (userData) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authAPI.register(userData);
          const { user, access_token } = response.data;
          
          localStorage.setItem('access_token', access_token);
          
          set({
            user,
            accessToken: access_token,
            isAuthenticated: true,
            isLoading: false,
          });
          
          return { success: true, user };
        } catch (error) {
          set({
            error: error.response?.data?.error || '注册失败',
            isLoading: false,
          });
          return { success: false, error: error.response?.data?.error || '注册失败' };
        }
      },

      login: async (credentials) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authAPI.login(credentials);
          const { user, access_token } = response.data;
          
          localStorage.setItem('access_token', access_token);
          
          set({
            user,
            accessToken: access_token,
            isAuthenticated: true,
            isLoading: false,
          });
          
          return { success: true, user };
        } catch (error) {
          set({
            error: error.response?.data?.error || '登录失败',
            isLoading: false,
          });
          return { success: false, error: error.response?.data?.error || '登录失败' };
        }
      },

      logout: () => {
        localStorage.removeItem('access_token');
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
          isLoading: false,
          error: null,
        });
      },

      fetchCurrentUser: async () => {
        set({ isLoading: true });
        try {
          const response = await authAPI.getCurrentUser();
          set({
            user: response.data.user,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          set({
            isAuthenticated: false,
            user: null,
            accessToken: null,
            isLoading: false,
          });
          localStorage.removeItem('access_token');
        }
      },

      updateUser: async (userData) => {
        set({ isLoading: true });
        try {
          const response = await authAPI.updateCurrentUser(userData);
          set({
            user: response.data.user,
            isLoading: false,
          });
          return { success: true, user: response.data.user };
        } catch (error) {
          set({
            error: error.response?.data?.error || '更新失败',
            isLoading: false,
          });
          return { success: false, error: error.response?.data?.error };
        }
      },

      setError: (error) => set({ error }),
      clearError: () => set({ error: null }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

export default useAuthStore;
