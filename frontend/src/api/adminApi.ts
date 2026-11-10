import axiosInstance from './axiosInstance';
import type {
  VideoResponse,
  VideoPublishPayload,
  ProcessingJobResponse,
  UserResponse,
} from '@/types';

export const adminApi = {
  /**
   * Reuses the existing Create Video API (POST /api/v1/videos)
   * to publish an existing transcoded video or create new records.
   */
  publishVideo: async (payload: VideoPublishPayload): Promise<VideoResponse> => {
    const response = await axiosInstance.post<VideoResponse>('/api/v1/videos', {
      ...payload,
      status: 'published',
    });
    return response.data;
  },

  /**
   * Unpublish video so it is immediately removed from normal users' view.
   */
  unpublishVideo: async (videoId: number): Promise<VideoResponse> => {
    try {
      const response = await axiosInstance.post<VideoResponse>(`/api/v1/videos/${videoId}/unpublish`);
      return response.data;
    } catch {
      // Fallback to PATCH if unpublish route differs
      const response = await axiosInstance.patch<VideoResponse>(`/api/v1/videos/${videoId}`, {
        status: 'unpublished',
      });
      return response.data;
    }
  },

  /**
   * Retry failed video transcoding.
   */
  retryTranscoding: async (
    videoId: number
  ): Promise<{ message: string; job_id: number; video_id: number }> => {
    const response = await axiosInstance.post<{ message: string; job_id: number; video_id: number }>(
      `/api/v1/videos/${videoId}/retry`
    );
    return response.data;
  },

  /**
   * Fetch all videos with admin access, including pending and failed videos.
   */
  getAllVideos: async (status: string = 'all', limit: number = 100, offset: number = 0): Promise<VideoResponse[]> => {
    const response = await axiosInstance.get<VideoResponse[]>('/api/v1/videos', {
      params: { status, limit, offset },
    });
    return response.data;
  },

  /**
   * Update video metadata (title, description, thumbnail_path, etc.)
   */
  updateVideo: async (
    videoId: number,
    data: { title?: string; description?: string; thumbnail_path?: string; status?: string }
  ): Promise<VideoResponse> => {
    const response = await axiosInstance.patch<VideoResponse>(`/api/v1/videos/${videoId}`, data);
    return response.data;
  },

  /**
   * Permanently delete video from backend.
   */
  deleteVideo: async (videoId: number): Promise<void> => {
    await axiosInstance.delete(`/api/v1/videos/${videoId}`);
  },

  /**
   * Get transcoding job status details.
   */
  getJobStatus: async (jobId: number): Promise<ProcessingJobResponse> => {
    const response = await axiosInstance.get<ProcessingJobResponse>(`/api/v1/videos/jobs/${jobId}`);
    return response.data;
  },

  /**
   * Assign or update user roles (ADMIN only).
   */
  updateUserRole: async (userId: number, role: 'ADMIN' | 'USER'): Promise<UserResponse> => {
    const response = await axiosInstance.put<UserResponse>(`/api/v1/user/${userId}/role`, { role });
    return response.data;
  },
};
