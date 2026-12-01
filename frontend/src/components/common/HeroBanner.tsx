import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Info, Heart, Check, Film, Clock, Sparkles } from 'lucide-react';
import type { VideoResponse } from '@/types';
import { useOttStore } from '@/store/ottStore';

interface HeroBannerProps {
  video: VideoResponse;
}

export default function HeroBanner({ video }: HeroBannerProps) {
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);
  const { isInWatchlist, addToWatchlist, removeFromWatchlist } = useOttStore();

  const inWatchlist = isInWatchlist(video.id);

  const getBackdropUrl = () => {
    if (!video.thumbnail_path) return null;
    if (video.thumbnail_path.startsWith('http')) return video.thumbnail_path;
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    return `${base}${video.thumbnail_path.startsWith('/') ? '' : '/'}${video.thumbnail_path}`;
  };

  const backdropUrl = getBackdropUrl();

  const formatDuration = (seconds: number | null) => {
    if (!seconds || seconds <= 0) return null;
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const durationStr = formatDuration(video.duration);
  const yearStr = video.published_at
    ? new Date(video.published_at).getFullYear()
    : new Date(video.created_at).getFullYear();

  const handleToggleWatchlist = () => {
    if (inWatchlist) {
      removeFromWatchlist(video.id);
    } else {
      addToWatchlist(video);
    }
  };

  return (
    <div className="relative w-full h-[75vh] sm:h-[80vh] lg:h-[88vh] overflow-hidden bg-neutral-950 ">
      {/* Background Cinematic Visual */}
      {backdropUrl && !imgError ? (
        <img
          src={backdropUrl}
          alt={video.title}
          className="w-full h-full object-cover object-center filter brightness-90 scale-105 animate-in fade-in duration-700"
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-r from-red-950/60 via-neutral-900 to-black flex items-center justify-center">
          {/* Subtle animated background artwork */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(229,9,20,0.18),transparent_60%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_70%,rgba(245,158,11,0.1),transparent_60%)]" />
        </div>
      )}

      {/* Layered Vignette Overlays for pure OTT aesthetic */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/50 to-transparent" />
      {/* <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/80 to-transparent" /> */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent" />

      {/* Hero Content Container */}
      <div className="absolute bottom-7 left-0 right-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20 z-10">
        <div className="max-w-2xl">
          {/* Platform & Badge Header */}
          <div className="flex items-center gap-2.5 mb-3 flex-wrap">
            <span className="flex items-center gap-1 bg-red-600 text-white text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded shadow-lg tracking-wider">
              <Sparkles size={12} />
              Featured Spotlight
            </span>
            <span className="text-neutral-300 text-xs font-semibold uppercase tracking-wider bg-black/40 backdrop-blur-sm border border-white/10 px-2 py-0.5 rounded">
              Ultra HD 4K
            </span>
            {/* <span className="text-neutral-400 text-xs font-semibold uppercase tracking-wider">
              StreamX Exclusive
            </span> */}
          </div>

          {/* Title */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight mb-4 drop-shadow-2xl leading-none">
            {video.title}
          </h1>

          {/* Metadata pill row */}
          <div className="flex items-center gap-3 text-sm text-neutral-300 mb-5 flex-wrap">
            {yearStr && <span className="font-semibold text-white">{yearStr}</span>}
            <span className="border border-neutral-600 text-neutral-300 text-[10px] font-bold px-1.5 py-0.2 rounded">
              16+
            </span>
            {durationStr && (
              <span className="flex items-center gap-1 text-neutral-300 font-medium">
                <Clock size={14} className="text-neutral-400" />
                {durationStr}
              </span>
            )}
            <span className="bg-white/10 text-white text-[10px] font-bold tracking-widest px-1.5 py-0.5 rounded uppercase">
              Adaptive HLS
            </span>
          </div>

          {/* Description */}
          <p className="text-neutral-300 text-sm sm:text-base leading-relaxed mb-8 line-clamp-3 drop-shadow">
            {video.description ||
              'Experience premium cinematic video playback powered by intelligent multi-bitrate HLS streaming and real-time QoS telemetry.'}
          </p>

          {/* Actions */}
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
            <button
              onClick={() => navigate(`/player/${video.id}`)}
              className="flex items-center gap-2.5 bg-white hover:bg-neutral-200 text-black font-extrabold px-7 py-3 rounded-md shadow-2xl transition-all duration-200 hover:scale-105"
            >
              <Play size={20} fill="currentColor" />
              <span>Play Now</span>
            </button>

            <button
              onClick={() => navigate(`/details/${video.id}`)}
              className="flex items-center gap-2 bg-neutral-800/80 hover:bg-neutral-700/80 text-white font-semibold px-6 py-3 rounded-md backdrop-blur-md border border-white/10 transition-all hover:scale-105"
            >
              <Info size={18} />
              <span>More Info</span>
            </button>

            <button
              onClick={handleToggleWatchlist}
              className={`w-12 h-12 rounded-md flex items-center justify-center border transition-all ${
                inWatchlist
                  ? 'bg-red-600/20 border-red-500/50 text-red-400 hover:bg-red-600/30'
                  : 'bg-black/40 border-white/20 text-white hover:bg-white/10'
              }`}
              title={inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
            >
              {inWatchlist ? <Check size={20} /> : <Heart size={20} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
