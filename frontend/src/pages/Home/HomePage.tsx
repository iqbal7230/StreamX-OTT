import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { videoApi } from '@/api/videoApi';
import { useOttStore } from '@/store/ottStore';
import HeroBanner from '@/components/common/HeroBanner';
import ContentRow from '@/components/common/ContentRow';
import { SkeletonHero, SkeletonRow } from '@/components/common/SkeletonLoader';
import ErrorState from '@/components/common/ErrorState';
import { Film, UploadCloud, PlayCircle, Sparkles } from 'lucide-react';
import type { VideoResponse } from '@/types';

export default function HomePage() {
  const [videos, setVideos] = useState<VideoResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { continueWatching, watchlist } = useOttStore();

  const fetchCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await videoApi.getVideos({ status: 'ready', limit: 100 });
      setVideos(data);
    } catch (err: unknown) {
      console.error('Failed to load video catalog:', err);
      setError('Unable to connect to streaming API. Please verify backend is running on port 8000.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141414]">
        <SkeletonHero />
        <div className="mt-8">
          <SkeletonRow count={5} />
          <SkeletonRow count={5} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#141414] pt-24">
        <ErrorState message={error} onRetry={fetchCatalog} />
      </div>
    );
  }

  const heroVideo = videos.length > 0 ? videos[0] : null;

  // Filter sections
  const trendingVideos = videos.slice(0, 10);
  const recentVideos = [...videos].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const featuredSection = videos.slice(1, 12);

  // Continue watching map: videoId -> progressPercent
  const cwProgressMap: Record<number, number> = {};
  continueWatching.forEach((cw) => {
    cwProgressMap[cw.video.id] = cw.percentage;
  });

  return (
    <div className="min-h-screen bg-[#141414] text-white">
      {/* Cinematic Hero */}
      {heroVideo ? (
        <HeroBanner video={heroVideo} />
      ) : (
        <div className="relative pt-32 pb-20 px-6 max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-red-600/20 text-red-400 px-3 py-1 rounded-full text-xs font-semibold uppercase mb-4 border border-red-500/20">
            <Sparkles size={14} />
            Streaming Engine Online
          </div>
          <h1 className="text-4xl sm:text-6xl font-black mb-6 tracking-tight">
            Welcome to <span className="text-red-600">StreamX</span>
          </h1>
          <p className="text-neutral-400 text-lg max-w-2xl mx-auto mb-8">
            Your high-fidelity OTT streaming platform is initialized and connected to the backend. Upload your first video to start streaming!
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold px-6 py-3 rounded-md shadow-lg transition-all hover:scale-105"
            >
              <UploadCloud size={18} />
              <span>Upload Video</span>
            </Link>
            <Link
              to="/movies"
              className="inline-flex items-center gap-2 bg-neutral-800 hover:bg-neutral-700 text-white font-semibold px-6 py-3 rounded-md transition-all"
            >
              <PlayCircle size={18} />
              <span>Explore Library</span>
            </Link>
          </div>
        </div>
      )}

      {/* Rows Container */}
      <div className={heroVideo ? '-mt-16 sm:-mt-24 relative z-20 pb-16 space-y-2' : 'pb-16'}>
        {/* Continue Watching (client persisted) */}
        {continueWatching.length > 0 && (
          <ContentRow
            title="Continue Watching"
            subtitle="Pick up right where you left off"
            items={continueWatching.map((item) => item.video)}
            progressMap={cwProgressMap}
          />
        )}

        {/* My Watchlist preview if user has saved items */}
        {watchlist.length > 0 && (
          <ContentRow
            title="My Watchlist"
            subtitle="Your saved movies and videos"
            items={watchlist}
          />
        )}

        {/* Trending Now */}
        {trendingVideos.length > 0 && (
          <ContentRow
            title="🔥 Trending Now"
            subtitle="Most watched this week on StreamX"
            items={trendingVideos}
          />
        )}

        {/* Recently Added */}
        {recentVideos.length > 0 && (
          <ContentRow
            title="✨ Latest Releases"
            subtitle="Recently transcoded and published"
            items={recentVideos}
          />
        )}

        {/* More to Watch */}
        {featuredSection.length > 0 && (
          <ContentRow
            title="Recommended For You"
            subtitle="Curated based on your playback tastes"
            items={featuredSection}
          />
        )}

        {/* Studio Upload Banner CTA */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-neutral-900 via-neutral-900 to-red-950/40 border border-neutral-800 p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
            <div className="max-w-xl">
              <span className="text-red-500 text-xs font-bold uppercase tracking-wider">StreamX Creator Studio</span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-white mt-1 mb-2">
                Have videos you want to stream?
              </h3>
              <p className="text-neutral-400 text-sm leading-relaxed">
                Upload MP4, MOV, or MKV videos directly to the backend. Our Celery and FFmpeg pipeline automatically transcodes them into multi-bitrate HLS streams with signed token playback.
              </p>
            </div>
            <Link
              to="/upload"
              className="flex-shrink-0 flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold px-6 py-3.5 rounded-lg shadow-xl shadow-red-600/20 transition-all hover:scale-105"
            >
              <UploadCloud size={20} />
              <span>Launch Studio</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
