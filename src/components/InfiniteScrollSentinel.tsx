import React, { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';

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

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      {
        rootMargin: '360px 0px',
        threshold: 0.01,
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadedCount, onLoadMore]);

  if (totalCount <= batchSize) return null;

  return (
    <div
      ref={sentinelRef}
      className="flex flex-col items-center justify-center gap-2 pt-5 pb-2 text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]"
    >
      {hasMore ? (
        <>
          <div className="inline-flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E60012] dark:text-[#F87171]" />
            <span>
              {loadedCount.toLocaleString('ko-KR')} /{' '}
              {totalCount.toLocaleString('ko-KR')}개 표시 중 · 스크롤하면 자동으로 더 불러옵니다
            </span>
          </div>
          <button
            type="button"
            onClick={onLoadMore}
            className="cursor-pointer rounded-md border border-[#E5E7EB] bg-white px-3 py-1 text-[11px] font-medium text-[#374151] transition-colors hover:border-[#111827] hover:text-[#111827] dark:border-[#2A313C] dark:bg-[#161B22] dark:text-[#D1D5DB] dark:hover:border-[#9CA3AF] dark:hover:text-white"
          >
            더 불러오기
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
