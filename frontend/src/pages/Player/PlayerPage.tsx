import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  ArrowLeft,
  Loader2,
  RotateCcw,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { videoApi } from '@/api/videoApi';
import { analyticsApi } from '@/api/analyticsApi';
import { useOttStore } from '@/store/ottStore';
import ErrorState from '@/components/common/ErrorState';
import type { VideoResponse } from '@/types';

export default function PlayerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // Video & Stream State
  const [video, setVideo] = useState<VideoResponse | null>(null);
  const [hlsUrl, setHlsUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Playback Controls State
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [buffering, setBuffering] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [streamQuality, setStreamQuality] = useState<string>('Auto');
  const [levels, setLevels] = useState<{ id: number; name: string }[]>([]);

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionIdRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `session_${Date.now()}`
  );
  const watchStartRef = useRef<number>(Date.now());
  const lastProgressSaveRef = useRef<number>(0);

  const { saveProgress, getContinueWatchingItem } = useOttStore();

  // 1. Fetch Video Metadata and Playback Token
  useEffect(() => {
    if (!id) return;
    const loadStream = async () => {
      setLoading(true);
      setError(null);
      try {
        const videoData = await videoApi.getVideoById(Number(id));
        setVideo(videoData);

        const playbackData = await videoApi.getPlaybackUrl(Number(id));
        setHlsUrl(playbackData.hls_url);
      } catch (err: unknown) {
        console.error('Failed to load playback stream:', err);
        setError('Playback authorization failed or the stream is currently unavailable.');
      } finally {
        setLoading(false);
      }
    };

    loadStream();

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [id]);

  // 2. Initialize Hls.js or Native HLS
  useEffect(() => {
    if (!hlsUrl || !videoRef.current) return;

    const videoEl = videoRef.current;
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    const fullStreamUrl = hlsUrl.startsWith('http')
      ? hlsUrl
      : `${base}${hlsUrl.startsWith('/') ? '' : '/'}${hlsUrl}`;

    // Clean up old instance
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 90,
      });

      hls.loadSource(fullStreamUrl);
      hls.attachMedia(videoEl);

      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        // Collect available quality levels
        const qualityLevels = data.levels.map((lvl, index) => ({
          id: index,
          name: lvl.height ? `${lvl.height}p` : `${Math.round(lvl.bitrate / 1000)}k`,
        }));
        setLevels(qualityLevels);

        // Resume from previous progress if exists
        const resumeItem = getContinueWatchingItem(Number(id));
        if (resumeItem && resumeItem.progressSeconds > 10) {
          videoEl.currentTime = resumeItem.progressSeconds;
        }

        videoEl.play().catch(() => {
          // Autoplay was prevented by browser policy (user interaction needed)
          setIsPlaying(false);
        });

        // Send telemetry: playback_started
        analyticsApi.sendPlaybackEvent({
          video_id: Number(id),
          session_id: sessionIdRef.current,
          event_type: 'playback_started',
          position_seconds: videoEl.currentTime,
          startup_seconds: (Date.now() - watchStartRef.current) / 1000,
          occurred_at: new Date().toISOString(),
        });
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          console.error('Fatal HLS Error:', data);
          analyticsApi.sendPlaybackEvent({
            video_id: Number(id),
            session_id: sessionIdRef.current,
            event_type: 'playback_error',
            error_code: data.details || 'FATAL_HLS_ERROR',
            occurred_at: new Date().toISOString(),
          });

          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            setError('Stream playback failed. Please refresh or try again later.');
          }
        }
      });

      hlsRef.current = hls;
    } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      // Native Safari iOS/macOS HLS
      videoEl.src = fullStreamUrl;
      videoEl.addEventListener('loadedmetadata', () => {
        const resumeItem = getContinueWatchingItem(Number(id));
        if (resumeItem && resumeItem.progressSeconds > 10) {
          videoEl.currentTime = resumeItem.progressSeconds;
        }
        videoEl.play().catch(() => setIsPlaying(false));
      });
    } else {
      videoEl.src = fullStreamUrl;
    }
  }, [hlsUrl, id, getContinueWatchingItem]);

  // Auto-hide controls timer
  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
        setShowSettings(false);
      }
    }, 3500);
  }, [isPlaying]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleMouseMove = () => resetControlsTimeout();
    container.addEventListener('mousemove', handleMouseMove);
    return () => container.removeEventListener('mousemove', handleMouseMove);
  }, [resetControlsTimeout]);

  // Keyboard shortcuts (Space, Arrow keys, F for fullscreen, M for mute)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const videoEl = videoRef.current;
      if (!videoEl) return;

      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const newVol = Math.min(1, volume + 0.1);
        setVolume(newVol);
        videoEl.volume = newVol;
        setIsMuted(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const newVol = Math.max(0, volume - 0.1);
        setVolume(newVol);
        videoEl.volume = newVol;
        setIsMuted(newVol === 0);
      } else if (e.key === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'm') {
        e.preventDefault();
        toggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [volume, isPlaying]);

  const togglePlay = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (videoEl.paused) {
      videoEl.play();
      setIsPlaying(true);
    } else {
      videoEl.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.muted = !videoEl.muted;
    setIsMuted(videoEl.muted);
  };

  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    const newTime = Number(e.target.value);
    videoEl.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    const newVol = Number(e.target.value);
    videoEl.volume = newVol;
    setVolume(newVol);
    setIsMuted(newVol === 0);
  };

  const handlePlaybackRate = (rate: number) => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.playbackRate = rate;
    setPlaybackRate(rate);
    setShowSettings(false);
  };

  const handleQualityChange = (levelIndex: number) => {
    if (!hlsRef.current) return;
    hlsRef.current.currentLevel = levelIndex;
    if (levelIndex === -1) {
      setStreamQuality('Auto');
    } else {
      const found = levels.find((l) => l.id === levelIndex);
      setStreamQuality(found ? found.name : 'Custom');
    }
    setShowSettings(false);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs)) return '0:00';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-50 text-white">
        <Loader2 size={56} className="animate-spin text-red-600 mb-4" />
        <p className="text-sm font-semibold tracking-wider uppercase text-neutral-400">
          Acquiring HLS Playback Stream...
        </p>
      </div>
    );
  }

  if (error || !video) {
    return (
      <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-50 text-white p-6">
        <ErrorState message={error || 'Unable to play this video stream.'} />
        <button
          onClick={() => navigate(-1)}
          className="mt-6 flex items-center gap-2 bg-neutral-800 hover:bg-neutral-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors"
        >
          <ArrowLeft size={18} />
          <span>Return to Catalog</span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 bg-black z-50 select-none overflow-hidden group cursor-pointer"
      onClick={resetControlsTimeout}
    >
      {/* HTML5 Video Element */}
      <video
        ref={videoRef}
        className="w-full h-full object-contain"
        onClick={togglePlay}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onDurationChange={() => {
          if (videoRef.current) setDuration(videoRef.current.duration);
        }}
        onTimeUpdate={() => {
          if (!videoRef.current) return;
          const now = videoRef.current.currentTime;
          setCurrentTime(now);

          // Save progress & telemetry throttled to every 10 seconds
          if (Math.abs(now - lastProgressSaveRef.current) > 10) {
            lastProgressSaveRef.current = now;
            saveProgress(video, now, videoRef.current.duration);

            analyticsApi.sendPlaybackEvent({
              video_id: video.id,
              session_id: sessionIdRef.current,
              event_type: 'playback_progress',
              position_seconds: now,
              watch_duration_seconds: (Date.now() - watchStartRef.current) / 1000,
              occurred_at: new Date().toISOString(),
            });
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          if (videoRef.current) {
            saveProgress(video, videoRef.current.duration, videoRef.current.duration);
            analyticsApi.sendPlaybackEvent({
              video_id: video.id,
              session_id: sessionIdRef.current,
              event_type: 'playback_completed',
              position_seconds: videoRef.current.duration,
              watch_duration_seconds: (Date.now() - watchStartRef.current) / 1000,
              occurred_at: new Date().toISOString(),
            });
          }
        }}
        playsInline
      />

      {/* Buffering Spinner */}
      {buffering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <div className="bg-black/60 p-4 rounded-full backdrop-blur-md">
            <Loader2 size={48} className="animate-spin text-red-600" />
          </div>
        </div>
      )}

      {/* Center Quick Play Overlay when Paused */}
      {!isPlaying && !buffering && (
        <div
          onClick={togglePlay}
          className="absolute inset-0 flex items-center justify-center pointer-events-auto z-10"
        >
          <div className="w-20 h-20 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-2xl backdrop-blur-sm hover:scale-110 hover:bg-red-600 transition-all cursor-pointer">
            <Play size={36} fill="currentColor" className="ml-1" />
          </div>
        </div>
      )}

      {/* Controls Overlay */}
      <div
        className={`absolute inset-0 flex flex-col justify-between p-4 sm:p-6 transition-opacity duration-300 z-30 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between bg-gradient-to-b from-black/90 via-black/40 to-transparent p-4 -m-4 sm:-m-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="text-white hover:text-red-500 p-2 rounded-full hover:bg-white/10 transition-colors"
              title="Back"
            >
              <ArrowLeft size={24} />
            </button>
            <div>
              <h2 className="text-white font-bold text-base sm:text-lg line-clamp-1">{video.title}</h2>
              <div className="flex items-center gap-2 text-xs text-neutral-400">
                <span className="bg-red-600/80 text-white text-[10px] font-bold px-1.5 py-0.2 rounded uppercase">
                  HLS Streaming
                </span>
                <span>Adaptive Bitrate</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Control Bar */}
        <div className="bg-gradient-to-t from-black/95 via-black/70 to-transparent p-4 sm:p-6 -m-4 sm:-m-6 pt-16">
          {/* Seek Progress Bar */}
          <div className="flex items-center gap-3 mb-4 group/seek">
            <span className="text-xs font-mono text-neutral-300 min-w-[42px] text-right">
              {formatTime(currentTime)}
            </span>

            <div className="relative flex-1 flex items-center cursor-pointer">
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={handleSeek}
                className="w-full h-1.5 sm:h-2 bg-neutral-700/80 rounded-lg appearance-none cursor-pointer accent-red-600 hover:h-2.5 transition-all"
                style={{
                  background: `linear-gradient(to right, #e50914 ${(currentTime / (duration || 1)) * 100}%, rgba(255,255,255,0.2) ${(currentTime / (duration || 1)) * 100}%)`,
                }}
              />
            </div>

            <span className="text-xs font-mono text-neutral-400 min-w-[42px]">
              {formatTime(duration)}
            </span>
          </div>

          {/* Action Buttons Row */}
          <div className="flex items-center justify-between">
            {/* Left Controls: Play, Skip, Volume */}
            <div className="flex items-center gap-3 sm:gap-5">
              <button
                onClick={togglePlay}
                className="text-white hover:text-red-500 transition-colors p-1"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause size={26} /> : <Play size={26} fill="currentColor" />}
              </button>

              <button
                onClick={() => {
                  if (videoRef.current) {
                    videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
                  }
                }}
                className="text-neutral-300 hover:text-white transition-colors"
                title="Rewind 10s"
              >
                <RotateCcw size={20} />
              </button>

              <button
                onClick={() => {
                  if (videoRef.current) {
                    videoRef.current.currentTime = Math.min(
                      videoRef.current.duration,
                      videoRef.current.currentTime + 10
                    );
                  }
                }}
                className="text-neutral-300 hover:text-white transition-colors"
                title="Forward 10s"
              >
                <RotateCw size={20} />
              </button>

              {/* Volume Slider */}
              <div className="flex items-center gap-2 group/volume">
                <button
                  onClick={toggleMute}
                  className="text-white hover:text-red-500 transition-colors"
                >
                  {isMuted || volume === 0 ? <VolumeX size={22} /> : <Volume2 size={22} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolume}
                  className="w-16 sm:w-24 h-1 bg-neutral-600 rounded-lg appearance-none cursor-pointer accent-red-600"
                />
              </div>
            </div>

            {/* Right Controls: Quality, Speed, Fullscreen */}
            <div className="flex items-center gap-4 relative">
              {/* Quality & Speed Settings Toggle */}
              <button
                onClick={() => setShowSettings(!showSettings)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold tracking-wider transition-colors border ${
                  showSettings
                    ? 'bg-red-600 border-red-500 text-white'
                    : 'bg-black/50 border-neutral-700 text-neutral-300 hover:text-white'
                }`}
              >
                <Settings size={15} />
                <span>{streamQuality}</span>
              </button>

              {/* Settings Dropdown Popover */}
              {showSettings && (
                <div
                  className="absolute bottom-12 right-0 w-52 bg-neutral-900 border border-neutral-800 rounded-xl shadow-2xl p-3 z-50 text-xs"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Quality selector */}
                  <div className="mb-3">
                    <p className="font-bold text-neutral-400 uppercase tracking-wider text-[10px] mb-1.5">
                      Stream Quality
                    </p>
                    <div className="space-y-1">
                      <button
                        onClick={() => handleQualityChange(-1)}
                        className={`w-full text-left px-2.5 py-1.5 rounded transition-colors ${
                          streamQuality === 'Auto'
                            ? 'bg-red-600 text-white font-bold'
                            : 'text-neutral-300 hover:bg-neutral-800'
                        }`}
                      >
                        Auto (Adaptive)
                      </button>
                      {levels.map((lvl) => (
                        <button
                          key={lvl.id}
                          onClick={() => handleQualityChange(lvl.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded transition-colors ${
                            streamQuality === lvl.name
                              ? 'bg-red-600 text-white font-bold'
                              : 'text-neutral-300 hover:bg-neutral-800'
                          }`}
                        >
                          {lvl.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Speed selector */}
                  <div className="border-t border-neutral-800 pt-2">
                    <p className="font-bold text-neutral-400 uppercase tracking-wider text-[10px] mb-1.5">
                      Playback Speed
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {[0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => (
                        <button
                          key={rate}
                          onClick={() => handlePlaybackRate(rate)}
                          className={`px-2 py-1 rounded text-center font-mono ${
                            playbackRate === rate
                              ? 'bg-red-600 text-white font-bold'
                              : 'text-neutral-300 hover:bg-neutral-800'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Fullscreen Toggle */}
              <button
                onClick={toggleFullscreen}
                className="text-white hover:text-red-500 transition-colors p-1"
                aria-label="Toggle Fullscreen"
              >
                {isFullscreen ? <Minimize size={22} /> : <Maximize size={22} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
