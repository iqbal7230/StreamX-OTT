interface SkeletonCardProps {
  count?: number;
}

export function SkeletonCard() {
  return (
    <div className="flex-shrink-0 w-[160px] sm:w-[180px] md:w-[200px]">
      <div className="aspect-[2/3] skeleton rounded-md" />
      <div className="mt-2 space-y-1.5">
        <div className="h-4 skeleton w-3/4 rounded" />
        <div className="h-3 skeleton w-1/2 rounded" />
      </div>
    </div>
  );
}

export function SkeletonRow({ count = 7 }: SkeletonCardProps) {
  return (
    <section className="mb-8">
      <div className="h-6 skeleton w-48 mb-3 mx-4 sm:mx-6 rounded" />
      <div className="flex gap-3 overflow-hidden px-4 sm:px-6">
        {Array.from({ length: count }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </section>
  );
}

export function SkeletonHero() {
  return (
    <div className="w-full h-[70vh] sm:h-[80vh] lg:h-[85vh] skeleton">
      <div className="absolute bottom-16 left-10 space-y-4">
        <div className="h-12 skeleton w-96 rounded" />
        <div className="h-4 skeleton w-64 rounded" />
        <div className="h-5 skeleton w-80 rounded" />
        <div className="flex gap-3">
          <div className="h-10 skeleton w-32 rounded" />
          <div className="h-10 skeleton w-32 rounded" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonDetailPage() {
  return (
    <div className="pt-16">
      <div className="w-full h-[50vh] skeleton" />
      <div className="max-w-6xl mx-auto px-6 -mt-32 relative z-10">
        <div className="flex gap-8">
          <div className="w-64 aspect-[2/3] skeleton rounded-lg flex-shrink-0" />
          <div className="flex-1 space-y-4 pt-4">
            <div className="h-10 skeleton w-2/3 rounded" />
            <div className="h-4 skeleton w-1/3 rounded" />
            <div className="h-20 skeleton w-full rounded" />
            <div className="flex gap-3">
              <div className="h-12 skeleton w-36 rounded" />
              <div className="h-12 skeleton w-36 rounded" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
