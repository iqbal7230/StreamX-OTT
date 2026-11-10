import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ContentCard from './ContentCard';
import type { VideoResponse } from '@/types';

interface ContentRowProps {
  title: string;
  subtitle?: string;
  items: VideoResponse[];
  progressMap?: Record<number, number>; // videoId -> percentage
}

export default function ContentRow({ title, subtitle, items, progressMap }: ContentRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);

  if (!items || items.length === 0) return null;

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const scrollAmount = scrollRef.current.clientWidth * 0.75;
    const newScrollLeft =
      direction === 'left'
        ? scrollRef.current.scrollLeft - scrollAmount
        : scrollRef.current.scrollLeft + scrollAmount;

    scrollRef.current.scrollTo({ left: newScrollLeft, behavior: 'smooth' });
  };

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeftArrow(scrollLeft > 20);
    setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 20);
  };

  return (
    <section className="mb-10 relative group/row">
      <div className="mb-3 px-4 sm:px-6 lg:px-8 flex items-baseline justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{title}</h2>
          {subtitle && <p className="text-xs text-neutral-400 mt-0.5">{subtitle}</p>}
        </div>
      </div>

      <div className="relative">
        {/* Left Arrow */}
        {showLeftArrow && (
          <button
            onClick={() => scroll('left')}
            className="absolute left-0 top-0 bottom-10 z-20 w-12 bg-gradient-to-r from-black/90 to-transparent flex items-center justify-center opacity-0 group-hover/row:opacity-100 transition-all hover:w-14"
            aria-label="Scroll left"
          >
            <div className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/10 flex items-center justify-center text-white hover:bg-neutral-800 shadow-xl">
              <ChevronLeft size={22} />
            </div>
          </button>
        )}

        {/* Horizontal Scroll Track */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex gap-4 overflow-x-auto scrollbar-hide px-4 sm:px-6 lg:px-8 pb-4 pt-1"
        >
          {items.map((video) => (
            <ContentCard
              key={video.id}
              video={video}
              progressPercent={progressMap ? progressMap[video.id] : undefined}
            />
          ))}
        </div>

        {/* Right Arrow */}
        {showRightArrow && (
          <button
            onClick={() => scroll('right')}
            className="absolute right-0 top-0 bottom-10 z-20 w-12 bg-gradient-to-l from-black/90 to-transparent flex items-center justify-center opacity-0 group-hover/row:opacity-100 transition-all hover:w-14"
            aria-label="Scroll right"
          >
            <div className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/10 flex items-center justify-center text-white hover:bg-neutral-800 shadow-xl">
              <ChevronRight size={22} />
            </div>
          </button>
        )}
      </div>
    </section>
  );
}
