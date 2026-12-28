import React, { useEffect, useRef } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';

interface InfiniteScrollSentinelProps {
  loadedCount: number;
  totalCount: number;
  batchSize: number;
  onLoadMore: () => void;
}

export const InfiniteScrollSentinel: React.FC<InfiniteScrollSentinelProps> = ({
  loadedCount,
  totalCount,
  batchSize,
  onLoadMore,
}) => {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasMore = loadedCount < totalCount;
  // Auto-load only the first extra batch (e.g. 48 -> 96) so the footer & policy links remain easily reachable
  const canAutoLoad = hasMore && loadedCount < batchSize * 2;
  const remainingCount = Math.max(totalCount - loadedCount, 0);
  const nextBatchCount = Math.min(batchSize, remainingCount);

  useEffect(() => {
    if (!canAutoLoad) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      {
        rootMargin: '240px 0px',
        threshold: 0.01,
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [canAutoLoad, loadedCount, onLoadMore]);

  if (totalCount <= batchSize) return null;

  return (
    <div
      ref={sentinelRef}
      className="flex flex-col items-center justify-center gap-2.5 pt-5 pb-2 text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]"
    >
      {hasMore ? (
        <>
          <div className="inline-flex items-center gap-2 text-center">
            {canAutoLoad && (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#E60012] dark:text-[#F87171]" />
            )}
            <span>
              {loadedCount.toLocaleString('ko-KR')} /{' '}
              {totalCount.toLocaleString('ko-KR')}개 표시 중
              {canAutoLoad ? ' · 스크롤하면 한 번 더 자동으로 불러옵니다' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onLoadMore}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-semibold text-[#111827] transition-colors hover:border-[#E60012] hover:text-[#E60012] dark:border-[#374151] dark:bg-[#161B22] dark:text-[#F3F4F6] dark:hover:border-[#F87171] dark:hover:text-[#F87171]"
          >
            <span>{nextBatchCount.toLocaleString('ko-KR')}개 더 보기</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </>
      ) : (
        <span>
          전체 {totalCount.toLocaleString('ko-KR')}개를 모두 표시했습니다.
        </span>
      )}
    </div>
  );
};
