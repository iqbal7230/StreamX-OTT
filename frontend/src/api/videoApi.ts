import axiosInstance from './axiosInstance';
import type {
  VideoResponse,
  PlaybackUrlResponse,
  UploadResponse,
  ProcessingJobResponse,
  VideoQueryParams,
} from '@/types';

export const videoApi = {
  getVideos: async (params?: VideoQueryParams): Promise<VideoResponse[]> => {
    const response = await axiosInstance.get<VideoResponse[]>('/api/v1/videos', {
      params: {
        status: params?.status ?? 'ready',
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
      },
    });
    return response.data;
  },

  getVideoById: async (id: number): Promise<VideoResponse> => {
    const response = await axiosInstance.get<VideoResponse>(`/api/v1/videos/${id}`);
    return response.data;
  },

  getPlaybackUrl: async (videoId: number): Promise<PlaybackUrlResponse> => {
    const response = await axiosInstance.get<PlaybackUrlResponse>(`/api/v1/videos/${videoId}/playback`);
    return response.data;
  },

  uploadVideo: async (
    file: File,
    title: string,
    description?: string,
    onProgress?: (percent: number) => void
  ): Promise<UploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await axiosInstance.post<UploadResponse>('/api/v1/videos/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 0, // Disable 15s default timeout for large video uploads to S3
      params: {
        title,
        ...(description ? { description } : {}),
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onProgress) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    });
    return response.data;
  },

  getJobStatus: async (jobId: number): Promise<ProcessingJobResponse> => {
    const response = await axiosInstance.get<ProcessingJobResponse>(`/api/v1/videos/jobs/${jobId}`);
    return response.data;
  },

  updateVideo: async (
    videoId: number,
    data: { title?: string; description?: string; thumbnail_path?: string; status?: string }
  ): Promise<VideoResponse> => {
    const response = await axiosInstance.patch<VideoResponse>(`/api/v1/videos/${videoId}`, data);
    return response.data;
  },

  deleteVideo: async (videoId: number): Promise<void> => {
    await axiosInstance.delete(`/api/v1/videos/${videoId}`);
  },
};
