import { create } from 'zustand';
import type { VideoResponse, ContinueWatchingItem, WatchHistoryItem } from '@/types';

interface OttState {
  watchlist: VideoResponse[];
  continueWatching: ContinueWatchingItem[];
  watchHistory: WatchHistoryItem[];
  addToWatchlist: (video: VideoResponse) => void;
  removeFromWatchlist: (videoId: number) => void;
  isInWatchlist: (videoId: number) => boolean;
  saveProgress: (video: VideoResponse, positionSeconds: number, durationSeconds: number) => void;
  getContinueWatchingItem: (videoId: number) => ContinueWatchingItem | undefined;
  removeFromContinueWatching: (videoId: number) => void;
  clearHistory: () => void;
}

const STORAGE_KEYS = {
  WATCHLIST: 'ott_watchlist',
  CONTINUE_WATCHING: 'ott_continue_watching',
  HISTORY: 'ott_watch_history',
};

const loadInitial = <T>(key: string, fallback: T): T => {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch {
    return fallback;
  }
};

export const useOttStore = create<OttState>((set, get) => ({
  watchlist: loadInitial<VideoResponse[]>(STORAGE_KEYS.WATCHLIST, []),
  continueWatching: loadInitial<ContinueWatchingItem[]>(STORAGE_KEYS.CONTINUE_WATCHING, []),
  watchHistory: loadInitial<WatchHistoryItem[]>(STORAGE_KEYS.HISTORY, []),

  addToWatchlist: (video: VideoResponse) => {
    const current = get().watchlist;
    if (current.some((v) => v.id === video.id)) return;
    const updated = [video, ...current];
    localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(updated));
    set({ watchlist: updated });
  },

  removeFromWatchlist: (videoId: number) => {
    const updated = get().watchlist.filter((v) => v.id !== videoId);
    localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(updated));
    set({ watchlist: updated });
  },

  isInWatchlist: (videoId: number) => {
    return get().watchlist.some((v) => v.id === videoId);
  },

  saveProgress: (video: VideoResponse, positionSeconds: number, durationSeconds: number) => {
    if (durationSeconds <= 0) return;

    const percentage = Math.min(100, Math.round((positionSeconds / durationSeconds) * 100));
    const completed = percentage >= 90;

    // 1. Update Continue Watching
    const currentCW = get().continueWatching.filter((item) => item.video.id !== video.id);
    let updatedCW = currentCW;

    if (!completed && positionSeconds > 5) {
      const newItem: ContinueWatchingItem = {
        video,
        progressSeconds: Math.floor(positionSeconds),
        durationSeconds: Math.floor(durationSeconds),
        percentage,
        lastWatchedAt: new Date().toISOString(),
      };
      updatedCW = [newItem, ...currentCW].slice(0, 20); // Keep last 20
    }
    localStorage.setItem(STORAGE_KEYS.CONTINUE_WATCHING, JSON.stringify(updatedCW));

    // 2. Update Watch History
    const currentHistory = get().watchHistory.filter((item) => item.video.id !== video.id);
    const newHistoryItem: WatchHistoryItem = {
      video,
      watchedAt: new Date().toISOString(),
      progressSeconds: Math.floor(positionSeconds),
      durationSeconds: Math.floor(durationSeconds),
      completed,
    };
    const updatedHistory = [newHistoryItem, ...currentHistory].slice(0, 50);
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(updatedHistory));

    set({ continueWatching: updatedCW, watchHistory: updatedHistory });
  },

  getContinueWatchingItem: (videoId: number) => {
    return get().continueWatching.find((item) => item.video.id === videoId);
  },

  removeFromContinueWatching: (videoId: number) => {
    const updated = get().continueWatching.filter((item) => item.video.id !== videoId);
    localStorage.setItem(STORAGE_KEYS.CONTINUE_WATCHING, JSON.stringify(updated));
    set({ continueWatching: updated });
  },

  clearHistory: () => {
    localStorage.removeItem(STORAGE_KEYS.HISTORY);
    set({ watchHistory: [] });
  },
}));
