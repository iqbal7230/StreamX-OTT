import axiosInstance from './axiosInstance';
import type { UserResponse, TokenResponse } from '@/types';

export interface SignupPayload {
  username: string;
  email: string;
  password: string;
}

export interface SigninPayload {
  username: string;
  password: string;
}

export const authApi = {
  signup: async (data: SignupPayload): Promise<UserResponse> => {
    const response = await axiosInstance.post<UserResponse>('/api/v1/auth/signup', data);
    return response.data;
  },

  signin: async (data: SigninPayload): Promise<TokenResponse> => {
    const response = await axiosInstance.post<TokenResponse>('/api/v1/auth/signin', data);
    return response.data;
  },

  refreshToken: async (refreshToken: string): Promise<TokenResponse> => {
    const response = await axiosInstance.post<TokenResponse>('/api/v1/auth/refresh', {
      refresh_token: refreshToken,
    });
    return response.data;
  },

  getMe: async (): Promise<UserResponse> => {
    const response = await axiosInstance.get<UserResponse>('/api/v1/auth/me');
    return response.data;
  },
};
