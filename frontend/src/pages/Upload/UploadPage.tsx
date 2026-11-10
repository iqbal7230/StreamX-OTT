import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  Film,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  Clock,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { videoApi } from '@/api/videoApi';
import { useAuthStore } from '@/store/authStore';
import type { UploadResponse, ProcessingJobResponse } from '@/types';

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [jobStatus, setJobStatus] = useState<ProcessingJobResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  // Poll job status until completed or failed
  useEffect(() => {
    if (!uploadResult?.job_id) return;
    if (jobStatus?.status === 'completed' || jobStatus?.status === 'failed') return;

    const interval = setInterval(async () => {
      try {
        const job = await videoApi.getJobStatus(uploadResult.job_id);
        setJobStatus(job);
        if (job.status === 'completed' || job.status === 'failed') {
          clearInterval(interval);
        }
      } catch (err) {
        console.warn('Error polling job status:', err);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [uploadResult, jobStatus]);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const selected = e.dataTransfer.files[0];
      handleFileSelected(selected);
    }
  };

  const handleFileSelected = (selected: File) => {
    const validExtensions = ['mp4', 'mov', 'mkv', 'webm', 'm4v'];
    const ext = selected.name.split('.').pop()?.toLowerCase();

    if (!ext || !validExtensions.includes(ext)) {
      setError('Please select a valid video file (.mp4, .mov, .mkv, .webm, .m4v).');
      return;
    }

    setFile(selected);
    setError(null);
    if (!title) {
      // Auto-populate title from filename without extension
      const autoTitle = selected.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      setTitle(autoTitle);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/upload' } });
      return;
    }

    if (!file) {
      setError('Please select a video file to upload.');
      return;
    }

    if (!title.trim()) {
      setError('Please provide a title for your video.');
      return;
    }

    setIsUploading(true);
    setError(null);
    setUploadProgress(0);

    try {
      const result = await videoApi.uploadVideo(
        file,
        title.trim(),
        description.trim() || undefined,
        (percent) => setUploadProgress(percent)
      );

      setUploadResult(result);
      // Fetch initial job status
      const initialJob = await videoApi.getJobStatus(result.job_id);
      setJobStatus(initialJob);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setError(axiosErr.response?.data?.detail || 'Failed to upload video to streaming server.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setTitle('');
    setDescription('');
    setUploadProgress(0);
    setUploadResult(null);
    setJobStatus(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-[#141414] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8 pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-2 text-xs font-bold text-red-500 uppercase tracking-widest mb-1">
          <Sparkles size={14} />
          <span>StreamX Transcoding Studio</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Upload & Transcode Video</h1>
        <p className="text-neutral-400 text-sm mt-1">
          Files are transcoded using Celery and FFmpeg into adaptive multi-bitrate HLS streams.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-3 bg-red-600/15 border border-red-600/40 text-red-400 text-sm p-4 rounded-xl mb-6 animate-in fade-in">
          <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Upload Done & Transcoding Status Card */}
      {uploadResult && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 sm:p-8 mb-8 shadow-2xl">
          <div className="flex items-center gap-3 text-emerald-400 mb-4">
            <CheckCircle2 size={24} />
            <h2 className="text-xl font-bold text-white">Video Upload Complete!</h2>
          </div>

          <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 mb-6 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-400">Title:</span>
              <span className="font-semibold text-white">{uploadResult.video.title}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral-400">Video ID:</span>
              <span className="font-mono text-neutral-300">#{uploadResult.video.id}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral-400">Transcoding Job ID:</span>
              <span className="font-mono text-neutral-300">#{uploadResult.job_id}</span>
            </div>
            <div className="flex justify-between text-sm items-center pt-2 border-t border-neutral-800/80">
              <span className="text-neutral-400">HLS Pipeline Status:</span>
              <span
                className={`font-bold uppercase tracking-wider text-xs px-2.5 py-0.5 rounded ${
                  jobStatus?.status === 'completed'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : jobStatus?.status === 'failed'
                    ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1.5'
                }`}
              >
                {jobStatus?.status !== 'completed' && jobStatus?.status !== 'failed' && (
                  <Loader2 size={12} className="animate-spin" />
                )}
                {jobStatus?.status || 'Queued for Transcoding'}
              </span>
            </div>
          </div>

          {jobStatus?.status === 'completed' && (
            <div className="space-y-4">
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300">
                <p className="font-bold text-sm mb-1">Status: PENDING_PUBLISH</p>
                <p>
                  Transcoding is complete! As per platform workflow, this video remains unpublished until an admin explicitly reviews and publishes it.
                </p>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => navigate('/admin')}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3 rounded-lg shadow-xl shadow-emerald-600/30 transition-all hover:scale-105 text-sm"
                >
                  <Sparkles size={16} />
                  <span>Review & Publish Video</span>
                </button>
                <button
                  onClick={() => navigate(`/player/${uploadResult.video.id}`)}
                  className="flex items-center gap-2 bg-neutral-800 hover:bg-neutral-700 text-white font-semibold px-5 py-3 rounded-lg transition-colors text-sm"
                >
                  <Play size={16} fill="currentColor" />
                  <span>Preview HLS Stream</span>
                </button>
                <button
                  onClick={handleReset}
                  className="text-neutral-400 hover:text-white text-xs font-semibold ml-auto"
                >
                  Upload Another Video
                </button>
              </div>
            </div>
          )}

          {jobStatus?.status === 'failed' && (
            <div>
              <p className="text-sm text-red-400 mb-4">
                Transcoding error: {jobStatus.error_message || 'Video processing encountered an error.'}
              </p>
              <button onClick={handleReset} className="btn-secondary text-sm">
                Try Again
              </button>
            </div>
          )}

          {jobStatus?.status !== 'completed' && jobStatus?.status !== 'failed' && (
            <div className="flex items-center justify-between text-xs text-neutral-400 pt-2">
              <span className="flex items-center gap-1.5">
                <Clock size={14} className="text-amber-400" />
                FFmpeg is generating HLS segments and playlist. This may take 30-90 seconds.
              </span>
              <button onClick={handleReset} className="hover:text-white underline">
                Upload New
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Upload Form */}
      {!uploadResult && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* File Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleFileDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer ${
              file
                ? 'border-red-500/70 bg-red-950/10'
                : 'border-neutral-700 hover:border-neutral-500 bg-neutral-900/40 hover:bg-neutral-900/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp4,.mov,.mkv,.webm,.m4v"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelected(e.target.files[0]);
                }
              }}
              className="hidden"
            />

            <div className="w-16 h-16 rounded-full bg-neutral-800 text-red-500 mx-auto flex items-center justify-center mb-4 shadow-lg">
              {file ? <Film size={30} /> : <UploadCloud size={30} />}
            </div>

            {file ? (
              <div>
                <p className="text-white font-bold text-base sm:text-lg mb-1 truncate max-w-md mx-auto">
                  {file.name}
                </p>
                <p className="text-neutral-400 text-xs">
                  {(file.size / (1024 * 1024)).toFixed(1)} MB • Click or drag to replace
                </p>
              </div>
            ) : (
              <div>
                <p className="text-white font-bold text-base sm:text-lg mb-1">
                  Choose a video file or drag & drop here
                </p>
                <p className="text-neutral-400 text-xs max-w-sm mx-auto">
                  Supports MP4, MOV, MKV, WebM up to 2 GB for automated HLS adaptive transcoding
                </p>
              </div>
            )}
          </div>

          {/* Metadata Fields */}
          <div className="bg-neutral-900/70 border border-neutral-800 rounded-2xl p-6 sm:p-8 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">
                Video Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Inception 4K Trailer"
                required
                className="w-full bg-neutral-800 border border-neutral-700 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">
                Description / Synopsis (Optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Brief summary of the video plot, actors, or content..."
                className="w-full bg-neutral-800 border border-neutral-700 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-red-500 resize-none"
              />
            </div>

            {/* Upload Progress Bar */}
            {isUploading && (
              <div className="pt-2">
                <div className="flex justify-between text-xs text-neutral-300 font-semibold mb-2">
                  <span>Uploading to media server...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-all duration-200 rounded-full"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isUploading || !file}
              className="w-full bg-red-600 hover:bg-red-700 disabled:bg-neutral-800 disabled:text-neutral-500 text-white font-extrabold py-3.5 rounded-lg shadow-xl shadow-red-600/20 transition-all flex items-center justify-center gap-2"
            >
              {isUploading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Uploading Video ({uploadProgress}%)...</span>
                </>
              ) : (
                <>
                  <UploadCloud size={20} />
                  <span>Start Upload & Transcoding</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
