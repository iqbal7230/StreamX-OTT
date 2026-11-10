import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, Film, X } from 'lucide-react';
import { videoApi } from '@/api/videoApi';
import ContentCard from '@/components/common/ContentCard';
import { SkeletonRow } from '@/components/common/SkeletonLoader';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import type { VideoResponse } from '@/types';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const [inputVal, setInputVal] = useState(query);
  const [allVideos, setAllVideos] = useState<VideoResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCatalog = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await videoApi.getVideos({ status: 'ready', limit: 100 });
        setAllVideos(data);
      } catch {
        setError('Failed to query streaming catalog.');
      } finally {
        setLoading(false);
      }
    };
    fetchCatalog();
  }, []);

  useEffect(() => {
    setInputVal(query);
  }, [query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputVal.trim()) {
      setSearchParams({ q: inputVal.trim() });
    } else {
      setSearchParams({});
    }
  };

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase().trim();
    return allVideos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        (v.description && v.description.toLowerCase().includes(q))
    );
  }, [allVideos, query]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141414] pt-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="h-8 w-48 bg-neutral-800 rounded mb-8 animate-pulse" />
        <SkeletonRow count={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#141414] pt-28 px-4">
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#141414] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Search Input Bar */}
      <div className="max-w-2xl mx-auto mb-10">
        <form onSubmit={handleSearchSubmit} className="relative flex items-center">
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="Search by title, keyword, or synopsis..."
            className="w-full bg-neutral-900 border border-neutral-700 text-white rounded-xl py-3.5 pl-12 pr-10 text-base focus:outline-none focus:border-red-500 shadow-xl placeholder-neutral-500 transition-colors"
          />
          <SearchIcon size={20} className="absolute left-4 text-neutral-400" />
          {inputVal && (
            <button
              type="button"
              onClick={() => {
                setInputVal('');
                setSearchParams({});
              }}
              className="absolute right-4 text-neutral-400 hover:text-white"
            >
              <X size={18} />
            </button>
          )}
        </form>
      </div>

      {/* Results Header */}
      {query ? (
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">
            Results for <span className="text-red-500">"{query}"</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Found {results.length} matching {results.length === 1 ? 'title' : 'titles'}
          </p>
        </div>
      ) : (
        <EmptyState
          icon={<SearchIcon size={52} className="text-neutral-600" />}
          title="Search the StreamX Library"
          description="Type any title name above to instantly find movies and videos."
          actionLabel="View All Catalog"
          actionPath="/movies"
        />
      )}

      {/* Results Grid */}
      {query && results.length === 0 ? (
        <EmptyState
          icon={<Film size={52} className="text-neutral-600" />}
          title={`No matches found for "${query}"`}
          description="Try checking for spelling errors or searching for broader terms."
          actionLabel="Explore All Videos"
          actionPath="/movies"
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {results.map((video) => (
            <ContentCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </div>
  );
}
