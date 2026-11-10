import { useEffect, useState, useMemo } from 'react';
import { videoApi } from '@/api/videoApi';
import ContentCard from '@/components/common/ContentCard';
import { SkeletonRow } from '@/components/common/SkeletonLoader';
import ErrorState from '@/components/common/ErrorState';
import EmptyState from '@/components/common/EmptyState';
import { Film, Filter, SlidersHorizontal } from 'lucide-react';
import type { VideoResponse } from '@/types';

export default function MoviesPage() {
  const [videos, setVideos] = useState<VideoResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'long' | 'short'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'duration' | 'title'>('newest');

  const fetchCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await videoApi.getVideos({ status: 'ready', limit: 100 });
      setVideos(data);
    } catch {
      setError('Failed to load video library.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, []);

  const filteredVideos = useMemo(() => {
    let result = [...videos];

    // Duration filter
    if (filterType === 'long') {
      result = result.filter((v) => (v.duration || 0) >= 300); // >= 5 minutes
    } else if (filterType === 'short') {
      result = result.filter((v) => (v.duration || 0) < 300); // < 5 minutes
    }

    // Sort
    if (sortBy === 'newest') {
      result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else if (sortBy === 'duration') {
      result.sort((a, b) => (b.duration || 0) - (a.duration || 0));
    } else if (sortBy === 'title') {
      result.sort((a, b) => a.title.localeCompare(b.title));
    }

    return result;
  }, [videos, filterType, sortBy]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141414] pt-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="h-8 w-48 bg-neutral-800 rounded mb-8 animate-pulse" />
        <SkeletonRow count={4} />
        <SkeletonRow count={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#141414] pt-28 px-4">
        <ErrorState message={error} onRetry={fetchCatalog} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#141414] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-4 border-b border-neutral-800">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Browse Video Library</h1>
          <p className="text-neutral-400 text-sm mt-1">
            {filteredVideos.length} streaming titles available in adaptive multi-bitrate HLS
          </p>
        </div>

        {/* Filter & Sort Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Duration Filter */}
          <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 p-1 rounded-lg text-xs">
            <Filter size={14} className="text-neutral-500 ml-1.5" />
            <button
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                filterType === 'all' ? 'bg-red-600 text-white font-bold' : 'text-neutral-400 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterType('long')}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                filterType === 'long' ? 'bg-red-600 text-white font-bold' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Full Length
            </button>
            <button
              onClick={() => setFilterType('short')}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                filterType === 'short' ? 'bg-red-600 text-white font-bold' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Shorts / Clips
            </button>
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-800 px-3 py-1.5 rounded-lg text-xs">
            <SlidersHorizontal size={14} className="text-neutral-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'duration' | 'title')}
              className="bg-transparent text-neutral-300 focus:outline-none cursor-pointer"
            >
              <option value="newest" className="bg-neutral-900 text-white">
                Newest Releases
              </option>
              <option value="duration" className="bg-neutral-900 text-white">
                Longest Duration
              </option>
              <option value="title" className="bg-neutral-900 text-white">
                Alphabetical (A-Z)
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Video Grid */}
      {filteredVideos.length === 0 ? (
        <EmptyState
          icon={<Film size={48} />}
          title="No videos match your filter"
          description="Try resetting the duration filter or check back later."
          actionLabel="Show All Videos"
          actionPath="/movies"
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {filteredVideos.map((video) => (
            <ContentCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </div>
  );
}
