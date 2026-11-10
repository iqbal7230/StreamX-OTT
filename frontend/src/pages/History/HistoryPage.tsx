import { useNavigate } from 'react-router-dom';
import { useOttStore } from '@/store/ottStore';
import EmptyState from '@/components/common/EmptyState';
import { History as HistoryIcon, Play, Trash2, Clock, CheckCircle2 } from 'lucide-react';
import type { WatchHistoryItem } from '@/types';

export default function HistoryPage() {
  const { watchHistory, clearHistory } = useOttStore();
  const navigate = useNavigate();

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '0m';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}m ${s}s`;
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Recently';
    }
  };

  return (
    <div className="min-h-screen bg-[#141414] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 mb-8 border-b border-neutral-800">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight flex items-center gap-3">
            <HistoryIcon size={30} className="text-red-500" />
            <span>Playback History</span>
          </h1>
          <p className="text-neutral-400 text-sm mt-1">
            Tracking your streaming sessions and resume points
          </p>
        </div>

        {watchHistory.length > 0 && (
          <button
            onClick={() => {
              if (window.confirm('Clear all watch history?')) {
                clearHistory();
              }
            }}
            className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-red-400 transition-colors bg-neutral-900 border border-neutral-800 px-3 py-1.5 rounded-lg"
          >
            <Trash2 size={14} />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {/* History List */}
      {watchHistory.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon size={54} className="text-neutral-600" />}
          title="No Watch History Yet"
          description="Start playing any video from our streaming library to automatically track your viewing history."
          actionLabel="Browse Catalog"
          actionPath="/"
        />
      ) : (
        <div className="space-y-4">
          {watchHistory.map((item: WatchHistoryItem) => {
            const percent =
              item.durationSeconds > 0
                ? Math.min(100, Math.round((item.progressSeconds / item.durationSeconds) * 100))
                : 0;

            return (
              <div
                key={`${item.video.id}_${item.watchedAt}`}
                onClick={() => navigate(`/player/${item.video.id}`)}
                className="group flex flex-col sm:flex-row items-start sm:items-center justify-between bg-neutral-900/60 hover:bg-neutral-800/80 border border-neutral-800/80 rounded-xl p-4 sm:p-5 transition-all cursor-pointer gap-4 shadow-md"
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-12 h-12 rounded-lg bg-red-600/20 text-red-500 flex items-center justify-center flex-shrink-0 group-hover:bg-red-600 group-hover:text-white transition-colors">
                    <Play size={20} fill="currentColor" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-white group-hover:text-red-400 transition-colors truncate">
                      {item.video.title}
                    </h3>
                    <div className="flex items-center gap-3 text-xs text-neutral-400 mt-1 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {formatDuration(item.progressSeconds)} / {formatDuration(item.durationSeconds)}
                      </span>
                      <span>•</span>
                      <span>{formatDate(item.watchedAt)}</span>
                      {item.completed && (
                        <span className="flex items-center gap-1 text-emerald-400 font-semibold text-[11px]">
                          <CheckCircle2 size={12} />
                          Completed
                        </span>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full max-w-md h-1.5 bg-neutral-800 rounded-full mt-2.5 overflow-hidden">
                      <div
                        className="h-full bg-red-600 rounded-full transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <span className="text-xs font-semibold text-neutral-400 bg-black/40 px-3 py-1.5 rounded-lg border border-white/5">
                    {percent}% watched
                  </span>
                  <button className="flex items-center gap-1.5 bg-white text-black hover:bg-neutral-200 text-xs font-bold px-3.5 py-1.5 rounded-lg transition-all shadow">
                    <Play size={12} fill="currentColor" />
                    <span>Resume</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
