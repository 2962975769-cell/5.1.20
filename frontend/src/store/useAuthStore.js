import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authAPI } from '../services/api';
import { getErrorMessage, ErrorCode } from '../utils/errorCodes';

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      errorCode: null,

      extractErrorInfo: (error) => {
        const errorData = error.response?.data;
        const errorCode = errorData?.error_code;
        const errorMessage = errorData?.error || getErrorMessage(errorCode, '操作失败');
        
        return {
          errorCode,
          errorMessage,
          details: errorData?.details,
        };
      },

      register: async (userData) => {
        set({ isLoading: true, error: null, errorCode: null });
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
          const { errorCode, errorMessage } = get().extractErrorInfo(error);
          
          set({
            error: errorMessage,
            errorCode,
            isLoading: false,
          });
          
          return { 
            success: false, 
            error: errorMessage,
            errorCode,
          };
        }
      },

      login: async (credentials) => {
        set({ isLoading: true, error: null, errorCode: null });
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
          const { errorCode, errorMessage } = get().extractErrorInfo(error);
          
          set({
            error: errorMessage,
            errorCode,
            isLoading: false,
          });
          
          return { 
            success: false, 
            error: errorMessage,
            errorCode,
          };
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
          errorCode: null,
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
          const { errorCode, errorMessage } = get().extractErrorInfo(error);
          set({
            error: errorMessage,
            errorCode,
            isLoading: false,
          });
          return { 
            success: false, 
            error: errorMessage,
            errorCode,
          };
        }
      },

      setError: (error, errorCode = null) => set({ error, errorCode }),
      clearError: () => set({ error: null, errorCode: null }),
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
