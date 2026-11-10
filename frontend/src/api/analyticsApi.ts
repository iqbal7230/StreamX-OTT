import axiosInstance from './axiosInstance';
import type { PlaybackEventCreate, PlaybackSummaryResponse } from '@/types';

export const analyticsApi = {
  sendPlaybackEvent: async (
    event: PlaybackEventCreate
  ): Promise<{ accepted: boolean; duplicate: boolean }> => {
    try {
      const response = await axiosInstance.post<{ accepted: boolean; duplicate: boolean }>(
        '/api/v1/analytics/events',
        event
      );
      return response.data;
    } catch (err) {
      // Analytics should never crash playback
      console.warn('Playback event submission failed silently:', err);
      return { accepted: false, duplicate: false };
    }
  },

  getVideoSummary: async (videoId: number): Promise<PlaybackSummaryResponse> => {
    const response = await axiosInstance.get<PlaybackSummaryResponse>(
      `/api/v1/analytics/videos/${videoId}/summary`
    );
    return response.data;
  },
};
