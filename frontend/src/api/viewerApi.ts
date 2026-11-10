import axiosInstance from './axiosInstance';
import type { ViewerContext } from '@/types';

export const viewerApi = {
  getViewerContext: async (): Promise<ViewerContext> => {
    const response = await axiosInstance.get<ViewerContext>('/api/v1/viewer/context');
    return response.data;
  },

  getHealth: async (): Promise<{ status: string; timestamp: string }> => {
    const response = await axiosInstance.get<{ status: string; timestamp: string }>('/api/v1/health');
    return response.data;
  },
};
