import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Info, Heart, Check, Film, Clock } from 'lucide-react';
import type { VideoResponse } from '@/types';
import { useOttStore } from '@/store/ottStore';

interface ContentCardProps {
  video: VideoResponse;
  progressPercent?: number;
}

export default function ContentCard({ video, progressPercent }: ContentCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [imgError, setImgError] = useState(false);
  const navigate = useNavigate();
  const { isInWatchlist, addToWatchlist, removeFromWatchlist } = useOttStore();

  const inWatchlist = isInWatchlist(video.id);

  const getThumbnailUrl = () => {
    if (!video.thumbnail_path) return null;
    if (video.thumbnail_path.startsWith('http')) return video.thumbnail_path;
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    return `${base}${video.thumbnail_path.startsWith('/') ? '' : '/'}${video.thumbnail_path}`;
  };

  const thumbnailUrl = getThumbnailUrl();

  const formatDuration = (seconds: number | null) => {
    if (!seconds || seconds <= 0) return null;
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s > 0 ? `${s}s` : ''}`;
    return `${s}s`;
  };

  const handleCardClick = () => {
    navigate(`/details/${video.id}`);
  };

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/player/${video.id}`);
  };

  const handleWatchlistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (inWatchlist) {
      removeFromWatchlist(video.id);
    } else {
      addToWatchlist(video);
    }
  };

  const durationStr = formatDuration(video.duration);
  const yearStr = video.published_at
    ? new Date(video.published_at).getFullYear()
    : new Date(video.created_at).getFullYear();

  // Consistent pleasant gradient for placeholder cards based on video id
  const gradientColors = [
    'from-rose-950 via-neutral-900 to-black',
    'from-blue-950 via-neutral-900 to-black',
    'from-purple-950 via-neutral-900 to-black',
    'from-amber-950 via-neutral-900 to-black',
    'from-emerald-950 via-neutral-900 to-black',
  ];
  const bgGradient = gradientColors[video.id % gradientColors.length];

  return (
    <div
      className="relative flex-shrink-0 w-[180px] sm:w-[210px] md:w-[230px] lg:w-[250px] cursor-pointer group select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleCardClick}
    >
      {/* Poster / Thumbnail Container */}
      <div className="relative aspect-[16/10] sm:aspect-[16/9] rounded-lg overflow-hidden bg-neutral-900 border border-neutral-800/80 shadow-lg group-hover:border-neutral-600 transition-all duration-300">
        {thumbnailUrl && !imgError ? (
          <img
            src={thumbnailUrl}
            alt={video.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${bgGradient} p-4 flex flex-col justify-between`}>
            <div className="flex items-center justify-between text-neutral-500">
              <Film size={20} className="text-red-500/80" />
              <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-400">
                HD 4K
              </span>
            </div>
            <div>
              <p className="text-white font-bold text-sm sm:text-base line-clamp-2 leading-snug drop-shadow-md">
                {video.title}
              </p>
            </div>
          </div>
        )}

        {/* Progress Bar for Continue Watching */}
        {progressPercent !== undefined && progressPercent > 0 && (
          <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-neutral-800">
            <div
              className="h-full bg-red-600 transition-all duration-300"
              style={{ width: `${Math.min(100, progressPercent)}%` }}
            />
          </div>
        )}

        {/* Hover Quick Actions Overlay */}
        <div
          className={`absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent flex flex-col justify-between p-3 transition-opacity duration-200 ${
            isHovered ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="flex justify-end gap-1.5">
            <button
              onClick={handleWatchlistClick}
              title={inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}
              className="w-8 h-8 rounded-full bg-neutral-900/90 text-white flex items-center justify-center hover:bg-neutral-800 transition-colors border border-white/20"
            >
              {inWatchlist ? (
                <Check size={14} className="text-emerald-400" />
              ) : (
                <Heart size={14} className="text-white" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <button
              onClick={handlePlayClick}
              className="flex items-center gap-1.5 bg-white text-black px-3 py-1.5 rounded-full text-xs font-bold hover:bg-neutral-200 shadow-md transition-all hover:scale-105"
            >
              <Play size={14} fill="currentColor" />
              <span>Play</span>
            </button>
            <button
              onClick={handleCardClick}
              className="text-neutral-300 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition-colors"
              title="Details"
            >
              <Info size={16} />
            </button>
          </div>
        </div>

        {/* Status Badge */}
        {/* {video.status !== 'ready' && (
          <div className="absolute top-2 left-2 bg-amber-500/90 text-black text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded shadow">
            {video.status}
          </div>
        )} */}

      </div>

      {/* Info details under card */}
      <div className="mt-2.5 px-0.5">
        <h3 className="text-sm font-semibold text-white group-hover:text-red-400 transition-colors truncate">
          {video.title}
        </h3>
        <div className="flex items-center gap-2 text-xs text-neutral-400 mt-1">
          {yearStr && <span>{yearStr}</span>}
          {durationStr && (
            <>
              <span className="w-1 h-1 rounded-full bg-neutral-600" />
              <span className="flex items-center gap-1">
                <Clock size={11} className="text-neutral-500" />
                {durationStr}
              </span>
            </>
          )}
          <span className="ml-auto text-[10px] font-bold uppercase tracking-wide border border-neutral-800 px-1.5 py-0.2 rounded text-neutral-400">
            HLS
          </span>
        </div>
      </div>
    </div>
  );
}
