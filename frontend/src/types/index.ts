// ==========================================
// BACKEND DATA MODELS & API SCHEMAS
// ==========================================

export type UserRole = 'ADMIN' | 'USER' | 'admin' | 'user';

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  role: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export type VideoStatus =
  | 'draft'
  | 'processing'
  | 'ready'
  | 'failed'
  | 'archived'
  | 'uploaded'
  | 'transcoding'
  | 'transcoding_failed'
  | 'pending_publish'
  | 'published'
  | 'unpublished'
  | 'UPLOADED'
  | 'TRANSCODING'
  | 'TRANSCODING_FAILED'
  | 'PENDING_PUBLISH'
  | 'PUBLISHED'
  | 'UNPUBLISHED';

export interface VideoResponse {
  id: number;
  title: string;
  description: string | null;
  duration: number | null; // duration in seconds
  status: VideoStatus;
  thumbnail_path: string | null;
  source_path: string | null;
  hls_path: string | null;
  processing_error: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  // UI computed or enriched fields
  category?: string;
  rating?: number;
  year?: number;
}

export interface PlaybackUrlResponse {
  video_id: number;
  expires_in: number;
  hls_url: string; // e.g. /api/v1/videos/1/hls/master.m3u8?token=...
}

export interface UploadResponse {
  video: VideoResponse;
  job_id: number;
}

export interface ProcessingJobResponse {
  id: number;
  video_id: number;
  status: 'queued' | 'running' | 'completed' | 'failed' | string;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface PlaybackEventCreate {
  video_id: number;
  session_id: string;
  client_event_id?: string | null;
  event_type: 'playback_started' | 'playback_progress' | 'playback_completed' | 'playback_error' | 'playback_rebuffer';
  position_seconds?: number | null;
  watch_duration_seconds?: number | null;
  startup_seconds?: number | null;
  rebuffer_seconds?: number | null;
  error_code?: string | null;
  occurred_at: string; // ISO string
}

export interface PlaybackSummaryResponse {
  video_id: number;
  total_events: number;
  starts: number;
  completions: number;
  errors: number;
  unique_sessions: number;
  total_watch_duration_seconds: number;
  average_watch_duration_seconds: number;
}

export interface ViewerContext {
  device_type: string;
  ip: string;
  browser: string;
  operating_system: string;
  country_code: string;
  location_precision: string;
}

// Payload for reusing existing Create Video API for publishing
export interface VideoPublishPayload {
  video_id?: number | null;
  title: string;
  description?: string | null;
  duration?: number | null;
  thumbnail_path?: string | null;
  status?: string;
}

export interface RoleUpdateRequest {
  role: 'ADMIN' | 'USER';
}

// ==========================================
// CLIENT-SIDE ENRICHED OTT MODELS
// ==========================================

export interface ContinueWatchingItem {
  video: VideoResponse;
  progressSeconds: number;
  durationSeconds: number;
  percentage: number;
  lastWatchedAt: string;
}

export interface WatchHistoryItem {
  video: VideoResponse;
  watchedAt: string;
  progressSeconds: number;
  durationSeconds: number;
  completed: boolean;
}

export interface VideoQueryParams {
  status?: string;
  limit?: number;
  offset?: number;
}
