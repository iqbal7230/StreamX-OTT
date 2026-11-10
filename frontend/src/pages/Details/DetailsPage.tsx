import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Play,
  Heart,
  Check,
  Clock,
  Calendar,
  Eye,
  BarChart3,
  Layers,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { videoApi } from '@/api/videoApi';
import { analyticsApi } from '@/api/analyticsApi';
import { useOttStore } from '@/store/ottStore';
import { SkeletonDetailPage } from '@/components/common/SkeletonLoader';
import ErrorState from '@/components/common/ErrorState';
import ContentRow from '@/components/common/ContentRow';
import type { VideoResponse, PlaybackSummaryResponse } from '@/types';

export default function DetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [video, setVideo] = useState<VideoResponse | null>(null);
  const [related, setRelated] = useState<VideoResponse[]>([]);
  const [summary, setSummary] = useState<PlaybackSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const { isInWatchlist, addToWatchlist, removeFromWatchlist } = useOttStore();

  const inWatchlist = video ? isInWatchlist(video.id) : false;

  useEffect(() => {
    if (!id) return;
    const fetchVideoDetails = async () => {
      setLoading(true);
      setError(null);
      try {
        const videoData = await videoApi.getVideoById(Number(id));
        setVideo(videoData);

        // Fetch related videos
        try {
          const allVideos = await videoApi.getVideos({ status: 'ready', limit: 12 });
          setRelated(allVideos.filter((v) => v.id !== Number(id)));
        } catch {
          // ignore related error
        }

        // Fetch playback summary analytics
        try {
          const summaryData = await analyticsApi.getVideoSummary(Number(id));
          setSummary(summaryData);
        } catch {
          // Analytics summary is optional / requires auth
        }
      } catch (err: unknown) {
        console.error('Error fetching video details:', err);
        setError('Video not found or is still undergoing HLS transcoding.');
      } finally {
        setLoading(false);
      }
    };

    fetchVideoDetails();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id]);

  const handleToggleWatchlist = () => {
    if (!video) return;
    if (inWatchlist) {
      removeFromWatchlist(video.id);
    } else {
      addToWatchlist(video);
    }
  };

  if (loading) return <SkeletonDetailPage />;

  if (error || !video) {
    return (
      <div className="min-h-screen bg-[#141414] pt-28 px-4">
        <ErrorState message={error || 'Video could not be loaded.'} onRetry={() => window.location.reload()} />
      </div>
    );
  }

  const getBackdropUrl = () => {
    if (!video.thumbnail_path) return null;
    if (video.thumbnail_path.startsWith('http')) return video.thumbnail_path;
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    return `${base}${video.thumbnail_path.startsWith('/') ? '' : '/'}${video.thumbnail_path}`;
  };

  const backdropUrl = getBackdropUrl();

  const formatDuration = (seconds: number | null) => {
    if (!seconds || seconds <= 0) return 'Variable';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const durationStr = formatDuration(video.duration);
  const yearStr = video.published_at
    ? new Date(video.published_at).getFullYear()
    : new Date(video.created_at).getFullYear();

  return (
    <div className="min-h-screen bg-[#141414] text-white">
      {/* Backdrop Header */}
      <div className="relative w-full h-[55vh] sm:h-[65vh] overflow-hidden bg-neutral-950">
        {backdropUrl && !imgError ? (
          <img
            src={backdropUrl}
            alt={video.title}
            className="w-full h-full object-cover object-center filter brightness-75 scale-105"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-neutral-900 via-neutral-950 to-black" />
        )}

        {/* Gradients */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#141414]/90 via-[#141414]/40 to-transparent" />

        {/* Top Back Button */}
        <div className="absolute top-20 left-4 sm:left-8 z-20">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 bg-black/60 hover:bg-black/90 text-neutral-300 hover:text-white px-3.5 py-1.5 rounded-full text-sm font-medium backdrop-blur-md border border-white/10 transition-colors"
          >
            <ArrowLeft size={16} />
            <span>Back</span>
          </button>
        </div>
      </div>

      {/* Main Content Info */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-36 sm:-mt-48 relative z-20 pb-20">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start">
          {/* Card Poster Preview */}
          <div className="w-48 sm:w-60 md:w-64 lg:w-72 aspect-[2/3] flex-shrink-0 rounded-xl overflow-hidden bg-neutral-900 border border-neutral-700 shadow-2xl relative">
            {backdropUrl && !imgError ? (
              <img src={backdropUrl} alt={video.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-red-950 to-neutral-900 p-6 flex flex-col justify-between">
                <span className="text-xs uppercase tracking-widest text-red-500 font-mono font-bold">
                  StreamX Original
                </span>
                <p className="text-white font-black text-xl leading-snug">{video.title}</p>
                <span className="text-[10px] text-neutral-400 font-mono">HLS Ready</span>
              </div>
            )}
            <div className="absolute top-3 right-3 bg-red-600 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
              4K HDR
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 pt-2">
            <div className="flex items-center gap-2 text-xs font-bold text-red-500 uppercase tracking-widest mb-2">
              <Sparkles size={14} />
              <span>Full Video Presentation</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight mb-4">
              {video.title}
            </h1>

            {/* Metadata Pills */}
            <div className="flex items-center gap-3 text-sm text-neutral-300 mb-6 flex-wrap">
              <span className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-800 px-2.5 py-1 rounded text-xs font-semibold">
                <Calendar size={13} className="text-neutral-400" />
                {yearStr}
              </span>
              <span className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-800 px-2.5 py-1 rounded text-xs font-semibold">
                <Clock size={13} className="text-neutral-400" />
                {durationStr}
              </span>
              <span className="bg-white/10 text-white text-[11px] font-bold px-2 py-0.5 rounded uppercase">
                Status: {video.status}
              </span>
              <span className="bg-emerald-500/20 text-emerald-400 text-[11px] font-bold px-2 py-0.5 rounded uppercase border border-emerald-500/30">
                HLS Multi-Bitrate
              </span>
            </div>

            {/* Description */}
            <p className="text-neutral-300 text-base sm:text-lg leading-relaxed mb-8 max-w-3xl">
              {video.description ||
                'No synopsis provided by the publisher. Enjoy smooth adaptive streaming with crystal-clear audio and zero buffering delays.'}
            </p>

            {/* Primary Action Buttons */}
            <div className="flex items-center gap-4 flex-wrap mb-10">
              <button
                onClick={() => navigate(`/player/${video.id}`)}
                className="flex items-center gap-2.5 bg-red-600 hover:bg-red-700 text-white font-extrabold px-8 py-3.5 rounded-lg shadow-xl shadow-red-600/30 transition-all hover:scale-105"
              >
                <Play size={20} fill="currentColor" />
                <span>Play Streaming Video</span>
              </button>

              <button
                onClick={handleToggleWatchlist}
                className={`flex items-center gap-2 font-semibold px-6 py-3.5 rounded-lg border transition-all ${
                  inWatchlist
                    ? 'bg-neutral-800 border-neutral-700 text-emerald-400'
                    : 'bg-neutral-900/80 hover:bg-neutral-800 border-neutral-700 text-white'
                }`}
              >
                {inWatchlist ? <Check size={18} /> : <Heart size={18} />}
                <span>{inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}</span>
              </button>
            </div>

            {/* Telemetry & Analytics Dashboard (real data from backend!) */}
            {summary && (
              <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-5 mb-10 max-w-3xl">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-400 mb-4">
                  <BarChart3 size={16} className="text-red-500" />
                  <span>Playback QoS & Streaming Telemetry (Real Backend Analytics)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                  <div className="bg-neutral-950/70 p-3 rounded-lg border border-neutral-800/80">
                    <p className="text-xl font-bold text-white">{summary.starts}</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5">Stream Plays</p>
                  </div>
                  <div className="bg-neutral-950/70 p-3 rounded-lg border border-neutral-800/80">
                    <p className="text-xl font-bold text-white">{summary.completions}</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5">Completions</p>
                  </div>
                  <div className="bg-neutral-950/70 p-3 rounded-lg border border-neutral-800/80">
                    <p className="text-xl font-bold text-white">
                      {Math.round(summary.total_watch_duration_seconds / 60)}m
                    </p>
                    <p className="text-[11px] text-neutral-400 mt-0.5">Total Watch Time</p>
                  </div>
                  <div className="bg-neutral-950/70 p-3 rounded-lg border border-neutral-800/80">
                    <p className="text-xl font-bold text-white">{summary.unique_sessions}</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5">Unique Sessions</p>
                  </div>
                </div>
              </div>
            )}

            {/* Video File Technical Specs */}
            <div className="border-t border-neutral-900 pt-6 max-w-3xl">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-3 flex items-center gap-2">
                <Layers size={14} />
                <span>Technical Stream Metadata</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 text-xs text-neutral-400">
                <div>
                  <span className="text-neutral-500">Video ID: </span>
                  <span className="font-mono text-neutral-300">#{video.id}</span>
                </div>
                <div>
                  <span className="text-neutral-500">HLS Manifest: </span>
                  <span className="font-mono text-neutral-300 truncate">
                    {video.hls_path || 'hls/master.m3u8'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500">Uploaded On: </span>
                  <span className="text-neutral-300">
                    {new Date(video.created_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500">Transcoder: </span>
                  <span className="text-neutral-300">FFmpeg 4K Multi-Variant HLS</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* More Like This Row */}
        {related.length > 0 && (
          <div className="mt-16">
            <ContentRow title="More Like This" subtitle="Recommended videos from catalog" items={related} />
          </div>
        )}
      </div>
    </div>
  );
}
