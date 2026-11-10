import { useOttStore } from '@/store/ottStore';
import ContentCard from '@/components/common/ContentCard';
import EmptyState from '@/components/common/EmptyState';
import { Heart, Trash2 } from 'lucide-react';

export default function WatchlistPage() {
  const { watchlist, removeFromWatchlist } = useOttStore();

  return (
    <div className="min-h-screen bg-[#141414] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 mb-8 border-b border-neutral-800">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight flex items-center gap-3">
            <Heart size={30} className="text-red-500 fill-red-500" />
            <span>My Watchlist</span>
          </h1>
          <p className="text-neutral-400 text-sm mt-1">
            {watchlist.length} saved {watchlist.length === 1 ? 'title' : 'titles'} ready for streaming
          </p>
        </div>

        {watchlist.length > 0 && (
          <button
            onClick={() => {
              if (window.confirm('Clear all items from your watchlist?')) {
                watchlist.forEach((v) => removeFromWatchlist(v.id));
              }
            }}
            className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-red-400 transition-colors bg-neutral-900 border border-neutral-800 px-3 py-1.5 rounded-lg"
          >
            <Trash2 size={14} />
            <span>Clear List</span>
          </button>
        )}
      </div>

      {/* Grid */}
      {watchlist.length === 0 ? (
        <EmptyState
          icon={<Heart size={54} className="text-neutral-600" />}
          title="Your Watchlist is Empty"
          description="Browse through the catalog and click the heart icon on any title to save it for later."
          actionLabel="Explore Movies & Videos"
          actionPath="/movies"
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {watchlist.map((video) => (
            <ContentCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </div>
  );
}
