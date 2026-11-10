import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw,
  EyeOff,
  Trash2,
  Edit3,
  UploadCloud,
  Film,
  Sparkles,
  Loader2,
  X,
  Check,
  Search,
} from 'lucide-react';
import { adminApi } from '@/api/adminApi';
import type { VideoResponse } from '@/types';

type DashboardTab = 'pending' | 'videos' | 'transcoding' | 'published';

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<DashboardTab>('pending');
  const [videos, setVideos] = useState<VideoResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  // Modals state
  const [publishingVideo, setPublishingVideo] = useState<VideoResponse | null>(null);
  const [editingVideo, setEditingVideo] = useState<VideoResponse | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editThumbnail, setThumbnail] = useState('')
  const [editDescription, setEditDescription] = useState('');

  const navigate = useNavigate();

  const fetchVideos = async () => {
    setLoading(true);
    try {
      const data = await adminApi.getAllVideos('all', 100);
      setVideos(data);
    } catch (err: unknown) {
      console.error('Failed to load admin videos:', err);
      showNotification('error', 'Failed to fetch video catalog from backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  // Status categorization
  const isPending = (v: VideoResponse) => {
    const s = (v.status || '').toLowerCase();
    return s === 'pending_publish' || s === 'pending';
  };

  const isPublished = (v: VideoResponse) => {
    const s = (v.status || '').toLowerCase();
    return s === 'published' || s === 'ready';
  };

  const isTranscoding = (v: VideoResponse) => {
    const s = (v.status || '').toLowerCase();
    return s === 'transcoding' || s === 'processing' || s === 'uploaded' || s === 'queued';
  };

  const isFailed = (v: VideoResponse) => {
    const s = (v.status || '').toLowerCase();
    return s === 'transcoding_failed' || s === 'failed';
  };

  // Filtered lists
  const pendingVideos = useMemo(() => videos.filter(isPending), [videos]);
  const publishedVideos = useMemo(() => videos.filter(isPublished), [videos]);
  const monitorVideos = useMemo(() => videos.filter((v) => isTranscoding(v) || isFailed(v)), [videos]);

  const displayedVideos = useMemo(() => {
    if (!searchFilter.trim()) return videos;
    const q = searchFilter.toLowerCase();
    return videos.filter(
      (v) => v.title.toLowerCase().includes(q) || (v.description && v.description.toLowerCase().includes(q))
    );
  }, [videos, searchFilter]);

  // Actions
  const handleOpenPublishModal = (video: VideoResponse) => {
    setPublishingVideo(video);
    setEditTitle(video.title);
    setEditDescription(video.description || '');
    setThumbnail(video.thumbnail_path || '')
  };

  const handleConfirmPublish = async () => {
    if (!publishingVideo) return;
    if (!editTitle.trim()) {
      showNotification('error', 'Title is required to publish.');
      return;
    }

    setActionLoadingId(publishingVideo.id);
    try {
      // Reusing the existing Create Video API (POST /api/v1/videos) with video_id
      await adminApi.publishVideo({
        video_id: publishingVideo.id,
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
        status: 'published',
      });

      showNotification('success', `"${editTitle}" is now PUBLISHED and live for normal users!`);
      setPublishingVideo(null);
      await fetchVideos();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      const msg = axiosErr.response?.data?.detail || 'Failed to publish video.';
      showNotification('error', msg);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleUnpublish = async (video: VideoResponse) => {
    if (!window.confirm(`Unpublish "${video.title}"? It will be immediately removed from users' catalog.`)) {
      return;
    }

    setActionLoadingId(video.id);
    try {
      await adminApi.unpublishVideo(video.id);
      showNotification('success', `"${video.title}" has been unpublished.`);
      await fetchVideos();
    } catch {
      showNotification('error', 'Failed to unpublish video.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRetryTranscoding = async (video: VideoResponse) => {
    setActionLoadingId(video.id);
    try {
      await adminApi.retryTranscoding(video.id);
      showNotification('success', `Transcoding job retried for "${video.title}".`);
      await fetchVideos();
    } catch {
      showNotification('error', 'Failed to retry transcoding job.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async (video: VideoResponse) => {
    if (!window.confirm(`Permanently delete "${video.title}"? This cannot be undone.`)) {
      return;
    }

    setActionLoadingId(video.id);
    try {
      await adminApi.deleteVideo(video.id);
      showNotification('success', `Video #${video.id} deleted successfully.`);
      setVideos((prev) => prev.filter((v) => v.id !== video.id));
    } catch {
      showNotification('error', 'Failed to delete video.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenEdit = (video: VideoResponse) => {
    setEditingVideo(video);
    setEditTitle(video.title);
    setEditDescription(video.description || '');
  };

  const handleSaveEdit = async () => {
    if (!editingVideo) return;
    setActionLoadingId(editingVideo.id);
    try {
      await adminApi.updateVideo(editingVideo.id, {
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
        thumbnail_path: editThumbnail || undefined,
      });
      showNotification('success', 'Video metadata updated successfully.');
      setEditingVideo(null);
      await fetchVideos();
    } catch {
      showNotification('error', 'Failed to update metadata.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds || seconds <= 0) return '—';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}m ${s}s`;
  };

  const getStatusBadge = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'published' || s === 'ready') {
      return (
        <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
          <CheckCircle2 size={12} />
          Published
        </span>
      );
    }
    if (s === 'pending_publish' || s === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded animate-pulse">
          <Clock size={12} />
          Pending Publish
        </span>
      );
    }
    if (s === 'transcoding' || s === 'processing' || s === 'uploaded' || s === 'queued') {
      return (
        <span className="inline-flex items-center gap-1 bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
          <Loader2 size={12} className="animate-spin" />
          Transcoding
        </span>
      );
    }
    if (s === 'transcoding_failed' || s === 'failed') {
      return (
        <span className="inline-flex items-center gap-1 bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
          <AlertTriangle size={12} />
          Failed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 bg-neutral-800 text-neutral-400 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
        {status}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#141414] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-20 right-6 z-50 p-4 rounded-xl shadow-2xl flex items-center gap-3 border animate-in slide-in-from-top-4 ${
            notification.type === 'success'
              ? 'bg-neutral-900 border-emerald-500/50 text-emerald-300'
              : 'bg-neutral-900 border-red-500/50 text-red-400'
          }`}
        >
          {notification.type === 'success' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
          <span className="text-sm font-semibold">{notification.message}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-8 border-b border-neutral-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-widest mb-1">
            <LayoutDashboard size={15} />
            <span>Administrator Control Center</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">OTT Studio Management</h1>
          <p className="text-neutral-400 text-sm mt-1">
            Oversee HLS video transcoding, inspect QoS telemetry, and publish content to users
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/upload')}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2.5 rounded-lg shadow-lg shadow-red-600/20 transition-all text-xs uppercase tracking-wider"
          >
            <UploadCloud size={16} />
            <span>Upload New Video</span>
          </button>
        </div>
      </div>

      {/* Key Metric Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div
          onClick={() => setActiveTab('pending')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'pending'
              ? 'bg-amber-500/10 border-amber-500/40 ring-2 ring-amber-500/20'
              : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-neutral-400 font-semibold mb-1">
            <span>Pending Publishing</span>
            <Clock size={16} className="text-amber-400" />
          </div>
          <p className="text-3xl font-black text-white">{pendingVideos.length}</p>
          <p className="text-[11px] text-amber-400/90 mt-1 font-medium">Awaiting admin review</p>
        </div>

        <div
          onClick={() => setActiveTab('published')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'published'
              ? 'bg-emerald-500/10 border-emerald-500/40 ring-2 ring-emerald-500/20'
              : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-neutral-400 font-semibold mb-1">
            <span>Published Videos</span>
            <CheckCircle2 size={16} className="text-emerald-400" />
          </div>
          <p className="text-3xl font-black text-white">{publishedVideos.length}</p>
          <p className="text-[11px] text-neutral-400 mt-1">Live for normal users</p>
        </div>

        <div
          onClick={() => setActiveTab('transcoding')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'transcoding'
              ? 'bg-blue-500/10 border-blue-500/40 ring-2 ring-blue-500/20'
              : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-neutral-400 font-semibold mb-1">
            <span>Transcoding Monitor</span>
            <Loader2 size={16} className="text-blue-400 animate-spin" />
          </div>
          <p className="text-3xl font-black text-white">{monitorVideos.length}</p>
          <p className="text-[11px] text-neutral-400 mt-1">Active jobs & failures</p>
        </div>

        <div
          onClick={() => setActiveTab('videos')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'videos'
              ? 'bg-neutral-800 border-neutral-600 ring-2 ring-white/10'
              : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-neutral-400 font-semibold mb-1">
            <span>Total Catalog</span>
            <Film size={16} className="text-neutral-400" />
          </div>
          <p className="text-3xl font-black text-white">{videos.length}</p>
          <p className="text-[11px] text-neutral-400 mt-1">All database records</p>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-2 border-b border-neutral-800 mb-6 overflow-x-auto scrollbar-hide">
        <button
          onClick={() => setActiveTab('pending')}
          className={`px-4 py-3 text-sm font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'pending'
              ? 'border-amber-500 text-amber-400'
              : 'border-transparent text-neutral-400 hover:text-white'
          }`}
        >
          <Clock size={16} />
          <span>Pending Publishing ({pendingVideos.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('videos')}
          className={`px-4 py-3 text-sm font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'videos'
              ? 'border-red-600 text-white'
              : 'border-transparent text-neutral-400 hover:text-white'
          }`}
        >
          <Film size={16} />
          <span>All Videos ({videos.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('transcoding')}
          className={`px-4 py-3 text-sm font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'transcoding'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-neutral-400 hover:text-white'
          }`}
        >
          <Loader2 size={16} />
          <span>Transcoding Monitor ({monitorVideos.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('published')}
          className={`px-4 py-3 text-sm font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'published'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-neutral-400 hover:text-white'
          }`}
        >
          <CheckCircle2 size={16} />
          <span>Published Videos ({publishedVideos.length})</span>
        </button>
      </div>

      {loading && (
        <div className="py-20 flex flex-col items-center justify-center text-neutral-400">
          <Loader2 size={36} className="animate-spin text-red-600 mb-3" />
          <span className="text-xs uppercase tracking-wider font-semibold">Loading platform videos...</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 1: PENDING PUBLISHING (CRITICAL ADMIN WORKFLOW)   */}
      {/* ========================================================= */}
      {!loading && activeTab === 'pending' && (
        <div>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">Awaiting Admin Approval</h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                These videos have finished FFmpeg transcoding and are ready for publishing via the Create Video API.
              </p>
            </div>
          </div>

          {pendingVideos.length === 0 ? (
            <div className="bg-neutral-900/40 border border-neutral-800 rounded-2xl p-12 text-center max-w-lg mx-auto">
              <CheckCircle2 size={48} className="text-emerald-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-white mb-1">No Pending Videos</h3>
              <p className="text-sm text-neutral-400 mb-6">
                All transcoded videos have been published or are still being processed by the worker.
              </p>
              <button
                onClick={() => navigate('/upload')}
                className="bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-lg transition-colors"
              >
                Upload Video
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {pendingVideos.map((video) => (
                <div
                  key={video.id}
                  className="bg-neutral-900 border border-neutral-800 hover:border-neutral-700 rounded-2xl p-6 shadow-xl flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div>
                        <span className="text-[10px] font-mono text-neutral-500 uppercase block mb-1">
                          VIDEO #{video.id}
                        </span>
                        <h3 className="text-lg font-bold text-white line-clamp-1">{video.title}</h3>
                      </div>
                      {getStatusBadge(video.status)}
                    </div>

                    <p className="text-sm text-neutral-400 line-clamp-2 mb-4">
                      {video.description || 'No description provided.'}
                    </p>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-neutral-950 p-3 rounded-lg border border-neutral-800/80 mb-5">
                      <div>
                        <span className="text-neutral-500">Duration: </span>
                        <span className="font-semibold text-neutral-300">{formatDuration(video.duration)}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500">HLS Output: </span>
                        <span className="font-mono text-emerald-400 truncate block">master.m3u8</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-neutral-500">Transcoded: </span>
                        <span className="text-neutral-400">{new Date(video.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-3 border-t border-neutral-800/80">
                    <button
                      onClick={() => navigate(`/player/${video.id}`)}
                      className="flex items-center gap-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition-colors"
                      title="Preview stream before publishing"
                    >
                      <Play size={13} fill="currentColor" />
                      <span>Preview</span>
                    </button>

                    <button
                      onClick={() => handleOpenEdit(video)}
                      className="flex items-center gap-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
                    >
                      <Edit3 size={13} />
                      <span>Edit Info</span>
                    </button>

                    <button
                      onClick={() => handleOpenPublishModal(video)}
                      disabled={actionLoadingId === video.id}
                      className="ml-auto flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider px-4 py-2 rounded-lg shadow-lg shadow-emerald-600/20 transition-all hover:scale-105"
                    >
                      {actionLoadingId === video.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Sparkles size={14} />
                      )}
                      <span>Publish Video</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 2: VIDEO MANAGEMENT (ALL VIDEOS TABLE)            */}
      {/* ========================================================= */}
      {!loading && activeTab === 'videos' && (
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="relative flex-1 max-w-sm">
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Filter videos by title..."
                className="w-full bg-neutral-900 border border-neutral-800 rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-red-500"
              />
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
            </div>
            <p className="text-xs text-neutral-400">
              Showing {displayedVideos.length} of {videos.length} videos
            </p>
          </div>

          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-neutral-950 text-neutral-400 text-xs uppercase tracking-wider border-b border-neutral-800">
                  <tr>
                    <th className="py-3.5 px-4">Video</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Duration</th>
                    <th className="py-3.5 px-4">Created Date</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800 text-neutral-300">
                  {displayedVideos.map((video) => (
                    <tr key={video.id} className="hover:bg-neutral-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-neutral-800 flex items-center justify-center flex-shrink-0 text-red-500 font-bold">
                            <Film size={18} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate max-w-xs">{video.title}</p>
                            <p className="text-xs text-neutral-500 font-mono">ID: #{video.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">{getStatusBadge(video.status)}</td>
                      <td className="py-3.5 px-4 text-xs font-mono">{formatDuration(video.duration)}</td>
                      <td className="py-3.5 px-4 text-xs text-neutral-400">
                        {new Date(video.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => navigate(`/details/${video.id}`)}
                            className="p-1.5 text-neutral-400 hover:text-white rounded hover:bg-neutral-800"
                            title="View Details"
                          >
                            <Film size={15} />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(video)}
                            className="p-1.5 text-neutral-400 hover:text-white rounded hover:bg-neutral-800"
                            title="Edit Metadata"
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(video)}
                            disabled={actionLoadingId === video.id}
                            className="p-1.5 text-neutral-400 hover:text-red-400 rounded hover:bg-neutral-800"
                            title="Delete Video"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 3: TRANSCODING MONITOR                           */}
      {/* ========================================================= */}
      {!loading && activeTab === 'transcoding' && (
        <div>
          <div className="mb-6">
            <h2 className="text-xl font-bold">Active Jobs & Transcoding Failures</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Live inspection of background Celery + FFmpeg media conversions.
            </p>
          </div>

          {monitorVideos.length === 0 ? (
            <div className="bg-neutral-900/40 border border-neutral-800 rounded-2xl p-12 text-center max-w-lg mx-auto">
              <CheckCircle2 size={48} className="text-emerald-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-white mb-1">Transcoding Queue Clean</h3>
              <p className="text-sm text-neutral-400">No active conversions or failed jobs at this time.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {monitorVideos.map((video) => (
                <div
                  key={video.id}
                  className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 flex-1">
                    <div className="w-12 h-12 rounded-xl bg-neutral-950 flex items-center justify-center flex-shrink-0 text-neutral-400 border border-neutral-800">
                      {isTranscoding(video) ? (
                        <Loader2 size={22} className="animate-spin text-blue-400" />
                      ) : (
                        <AlertTriangle size={22} className="text-red-500" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3">
                        <h4 className="font-bold text-white truncate">{video.title}</h4>
                        {getStatusBadge(video.status)}
                      </div>
                      <p className="text-xs text-neutral-400 mt-1">
                        Source: <span className="font-mono text-neutral-300">{video.source_path || 'uploads/raw.mp4'}</span>
                      </p>
                      {video.processing_error && (
                        <p className="text-xs text-red-400 bg-red-950/20 border border-red-500/20 p-2 rounded mt-2 font-mono">
                          Error: {video.processing_error}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {isFailed(video) && (
                      <button
                        onClick={() => handleRetryTranscoding(video)}
                        disabled={actionLoadingId === video.id}
                        className="flex items-center gap-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition-colors"
                      >
                        <RotateCcw size={14} />
                        <span>Retry Transcoding</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(video)}
                      disabled={actionLoadingId === video.id}
                      className="text-neutral-400 hover:text-red-400 p-2"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 4: PUBLISHED VIDEOS                              */}
      {/* ========================================================= */}
      {!loading && activeTab === 'published' && (
        <div>
          <div className="mb-6">
            <h2 className="text-xl font-bold">Public Streaming Videos</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              These titles are approved and live in the public catalog for normal users.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {publishedVideos.map((video) => (
              <div
                key={video.id}
                className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-bold text-white line-clamp-1">{video.title}</h3>
                    {getStatusBadge(video.status)}
                  </div>

                  <p className="text-xs text-neutral-400 line-clamp-2 mb-4">
                    {video.description || 'No description provided.'}
                  </p>

                  <div className="text-xs text-neutral-500 space-y-1 mb-4 bg-neutral-950 p-2.5 rounded-lg border border-neutral-800">
                    <div>
                      <span>Duration: </span>
                      <span className="font-semibold text-neutral-300">{formatDuration(video.duration)}</span>
                    </div>
                    <div>
                      <span>Published: </span>
                      <span className="text-neutral-300">
                        {video.published_at ? new Date(video.published_at).toLocaleDateString() : 'Active'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-neutral-800">
                  <button
                    onClick={() => navigate(`/player/${video.id}`)}
                    className="flex items-center gap-1 bg-white text-black text-xs font-bold px-3 py-1.5 rounded-lg hover:bg-neutral-200 transition-colors"
                  >
                    <Play size={12} fill="currentColor" />
                    <span>Watch</span>
                  </button>

                  <button
                    onClick={() => handleOpenEdit(video)}
                    className="p-1.5 text-neutral-400 hover:text-white rounded hover:bg-neutral-800"
                    title="Edit Metadata"
                  >
                    <Edit3 size={15} />
                  </button>

                  <button
                    onClick={() => handleUnpublish(video)}
                    disabled={actionLoadingId === video.id}
                    className="ml-auto flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1.5 rounded-lg transition-colors font-semibold"
                    title="Unpublish from user view"
                  >
                    <EyeOff size={13} />
                    <span>Unpublish</span>
                  </button>

                  <button
                    onClick={() => handleDelete(video)}
                    disabled={actionLoadingId === video.id}
                    className="p-1.5 text-neutral-400 hover:text-red-400 rounded hover:bg-neutral-800"
                    title="Delete"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* PUBLISH CONFIRMATION MODAL                                */}
      {/* ========================================================= */}
      {publishingVideo && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative">
            <button
              onClick={() => setPublishingVideo(null)}
              className="absolute top-5 right-5 text-neutral-400 hover:text-white"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-2.5 text-emerald-400 mb-2">
              <Sparkles size={22} />
              <h3 className="text-xl font-bold text-white">Publish Video to Platform</h3>
            </div>
            <p className="text-xs text-neutral-400 mb-6">
              This will activate the transcoded video using the existing Create Video API. Once published, it will be visible to all normal users.
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                  Video Title *
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                  Synopsis / Description
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  className="w-full bg-neutral-800 border border-neutral-700 text-white rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-800 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Video ID:</span>
                  <span className="font-mono text-neutral-300">#{publishingVideo.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Transcoded Stream:</span>
                  <span className="font-mono text-emerald-400">{publishingVideo.hls_path || 'hls/master.m3u8'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Target Publication Status:</span>
                  <span className="font-bold text-emerald-400 uppercase">PUBLISHED</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-800">
              <button
                onClick={() => setPublishingVideo(null)}
                className="px-4 py-2 text-sm text-neutral-400 hover:text-white font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPublish}
                disabled={actionLoadingId === publishingVideo.id || !editTitle.trim()}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold px-6 py-2.5 rounded-lg shadow-lg shadow-emerald-600/30 transition-all hover:scale-105"
              >
                {actionLoadingId === publishingVideo.id ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Publishing...</span>
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    <span>Confirm & Publish</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* EDIT METADATA MODAL                                       */}
      {/* ========================================================= */}
      {editingVideo && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative">
            <button
              onClick={() => setEditingVideo(null)}
              className="absolute top-5 right-5 text-neutral-400 hover:text-white"
            >
              <X size={20} />
            </button>

            <h3 className="text-xl font-bold text-white mb-4">Edit Video Metadata</h3>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                  Title *
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                  Thumnail Path
                </label>
                <input
                  type="text"
                  value={editThumbnail}
                  onChange={(e) => setThumbnail(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                  
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={4}
                  className="w-full bg-neutral-800 border border-neutral-700 text-white rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-red-500 resize-none"
                />
              </div>
              
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-800">
              <button
                onClick={() => setEditingVideo(null)}
                className="px-4 py-2 text-sm text-neutral-400 hover:text-white font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={actionLoadingId === editingVideo.id || !editTitle.trim()}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition-colors"
              >
                {actionLoadingId === editingVideo.id ? <Loader2 size={16} className="animate-spin" /> : null}
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
