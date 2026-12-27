import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
}) => {
  const totalPages = Math.ceil(totalItems / pageSize);
  if (totalPages <= 1) return null;

  const startIdx = (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(currentPage * pageSize, totalItems);

  const getPageNumbers = (): (number | 'ellipsis')[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    if (currentPage > 3) pages.push('ellipsis');

    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let p = start; p <= end; p++) {
      pages.push(p);
    }

    if (currentPage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  };

  return (
    <nav
      aria-label="페이지 이동"
      className="flex flex-col items-center justify-between gap-3 pt-4 sm:flex-row"
    >
      <p className="text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
        전체 {totalItems.toLocaleString('ko-KR')}개 중{' '}
        {startIdx.toLocaleString('ko-KR')}–{endIdx.toLocaleString('ko-KR')}번째
        표시 ({currentPage} / {totalPages} 페이지)
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="이전 페이지"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151] transition-colors enabled:cursor-pointer enabled:hover:bg-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2A313C] dark:bg-[#161B22] dark:text-[#D1D5DB] dark:enabled:hover:bg-[#1F2630]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {getPageNumbers().map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-1.5 text-xs text-[#9CA3AF]"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-current={entry === currentPage ? 'page' : undefined}
              className={`h-8 min-w-8 cursor-pointer rounded-lg px-2 text-xs font-medium transition-colors tabular-nums ${
                entry === currentPage
                  ? 'bg-[#111827] text-white dark:bg-[#F3F4F6] dark:text-[#111827]'
                  : 'border border-transparent text-[#4B5563] hover:border-[#E5E7EB] hover:bg-white dark:text-[#9CA3AF] dark:hover:border-[#2A313C] dark:hover:bg-[#161B22]'
              }`}
            >
              {entry}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="다음 페이지"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151] transition-colors enabled:cursor-pointer enabled:hover:bg-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2A313C] dark:bg-[#161B22] dark:text-[#D1D5DB] dark:enabled:hover:bg-[#1F2630]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
};
