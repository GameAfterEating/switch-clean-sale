import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  Languages,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { FilterSettings, SortOption } from '../types/game';
import {
  DEFAULT_FILTER_SETTINGS,
  DISCOUNT_RATE_PRESETS,
  MAX_SALE_PRICE_PRESETS,
  ORIGINAL_PRICE_PRESETS,
  SORT_OPTIONS,
} from '../utils/filters';

interface FilterPanelProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  filterSettings: FilterSettings;
  isCleanShieldActive: boolean;
  cleanFilterEnabled: boolean;
  onToggleCleanShield: () => void;
  onUpdateFilters: (patch: Partial<FilterSettings>) => void;
  onResetFilters: () => void;
  keywordBlacklist: string[];
  onAddKeyword: (keyword: string) => boolean;
  onRemoveKeyword: (keyword: string) => void;
  onResetKeywords: () => void;
  favoriteCount: number;
  isFloating?: boolean;
  onCloseFloating?: () => void;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  searchQuery,
  onSearchChange,
  filterSettings,
  isCleanShieldActive,
  cleanFilterEnabled,
  onToggleCleanShield,
  onUpdateFilters,
  onResetFilters,
  keywordBlacklist,
  onAddKeyword,
  onRemoveKeyword,
  onResetKeywords,
  favoriteCount,
  isFloating = false,
  onCloseFloating,
}) => {
  const [keywordsOpen, setKeywordsOpen] = useState(true);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [keywordInput, setKeywordInput] = useState('');
  const [priceInput, setPriceInput] = useState(
    filterSettings.minOriginalPrice > 0
      ? String(filterSettings.minOriginalPrice)
      : '',
  );

  // Sync custom numeric input when preset buttons change minOriginalPrice
  React.useEffect(() => {
    setPriceInput(
      filterSettings.minOriginalPrice > 0
        ? String(filterSettings.minOriginalPrice)
        : '',
    );
  }, [filterSettings.minOriginalPrice]);

  const handlePriceInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^\d]/g, '');
    setPriceInput(raw);
    const num = raw === '' ? 0 : Math.min(Number(raw), 500000);
    onUpdateFilters({ minOriginalPrice: num });
  };

  const handleAddKeywordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keywordInput.trim();
    if (!trimmed) return;
    if (onAddKeyword(trimmed)) {
      setKeywordInput('');
    }
  };

  const isCustomPrice =
    filterSettings.minOriginalPrice > 0 &&
    !ORIGINAL_PRICE_PRESETS.some(
      (p) => p.value === filterSettings.minOriginalPrice,
    );

  const activeDetailCount =
    (filterSettings.minOriginalPrice !== DEFAULT_FILTER_SETTINGS.minOriginalPrice
      ? 1
      : 0) +
    (filterSettings.minDiscountRate > 0 ? 1 : 0) +
    (filterSettings.maxSalePrice > 0 ? 1 : 0);

  return (
    <section
      aria-label="필터 및 정렬"
      className={`rounded-xl border border-[#E5E7EB] bg-white dark:border-[#2A313C] dark:bg-[#161B22] ${
        isFloating ? 'shadow-2xl ring-1 ring-black/5 dark:ring-white/10' : ''
      }`}
    >
      {isFloating && onCloseFloating && (
        <div className="flex items-center justify-between rounded-t-xl border-b border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 md:px-4 md:py-2 dark:border-[#2A313C] dark:bg-[#0D1117]">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827] dark:text-white">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#E60012]" />
            <span>필터 · 검색</span>
          </div>
          <button
            type="button"
            onClick={onCloseFloating}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#6B7280] transition-colors hover:bg-[#E5E7EB]/60 hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2630] dark:hover:text-white"
          >
            <span>접기</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {/* Top Row: Search, Sort, Toggles (compact 2-line bar on mobile; full layout on md+) */}
      <div className="flex flex-col gap-2 p-2.5 md:flex-row md:items-center md:justify-between md:gap-3 md:p-4">
        <div className="flex items-center gap-1.5 md:flex-1 md:max-w-md">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] md:left-3 md:h-4 md:w-4" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="게임 제목·배급사 검색..."
              className="h-8 w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] pr-7 pl-8 text-xs text-[#111827] placeholder-[#9CA3AF] transition-colors outline-none focus:border-[#E60012] focus:bg-white md:h-9 md:pr-8 md:pl-9 md:text-sm dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#F3F4F6] dark:focus:border-[#F87171]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="검색어 지우기"
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[#9CA3AF] hover:text-[#111827] md:right-2.5 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* 모바일 접기/펼치기 (검색창 우측 1줄 배치) */}
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => !prev)}
            aria-expanded={mobileExpanded}
            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap md:hidden ${
              mobileExpanded || activeDetailCount > 0
                ? 'border-[#111827] bg-[#111827] text-white dark:border-[#F3F4F6] dark:bg-[#F3F4F6] dark:text-[#111827]'
                : 'border-[#E5E7EB] bg-white text-[#374151] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#D1D5DB]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>{mobileExpanded ? '접기' : '필터'}</span>
            {!mobileExpanded && activeDetailCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E60012] px-1 text-[10px] font-bold leading-none text-white tabular-nums">
                {activeDetailCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap md:gap-2 md:overflow-visible">
          {/* 저품질 게임 제외 원클릭 토글 */}
          <button
            type="button"
            aria-pressed={isCleanShieldActive}
            onClick={onToggleCleanShield}
            title="정가 10,000원 미만·금지 키워드·차단 배급사·숨김 게임을 한 번에 제외하거나 해제합니다"
            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap md:h-9 md:gap-1.5 md:px-3 md:text-xs ${
              isCleanShieldActive
                ? 'border-[#E60012] bg-[#E60012] text-white shadow-xs hover:bg-[#CC0010]'
                : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#E60012]/50 hover:text-[#111827] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#D1D5DB] dark:hover:border-[#F87171]/60 dark:hover:text-white'
            }`}
          >
            {isCleanShieldActive ? (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ShieldOff className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="md:hidden">저품질 제외</span>
            <span className="hidden md:inline">저품질 게임 제외</span>
          </button>

          {/* 한국어 지원 토글 */}
          <button
            type="button"
            onClick={() =>
              onUpdateFilters({ koreanOnly: !filterSettings.koreanOnly })
            }
            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors whitespace-nowrap md:h-9 md:gap-1.5 md:px-3 md:text-xs ${
              filterSettings.koreanOnly
                ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46] dark:border-[#10B981] dark:bg-[#064E3B]/40 dark:text-[#6EE7B7]'
                : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630]'
            }`}
          >
            <Languages className="h-3.5 w-3.5 shrink-0" />
            <span className="md:hidden">한글</span>
            <span className="hidden md:inline">한국어 지원만</span>
          </button>

          {/* 찜한 게임 토글 */}
          <button
            type="button"
            onClick={() =>
              onUpdateFilters({ favoritesOnly: !filterSettings.favoritesOnly })
            }
            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors whitespace-nowrap md:h-9 md:gap-1.5 md:px-3 md:text-xs ${
              filterSettings.favoritesOnly
                ? 'border-[#E60012] bg-red-50 text-[#B91C1C] dark:border-[#F87171] dark:bg-red-950/40 dark:text-[#FCA5A5]'
                : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630]'
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 shrink-0 ${
                filterSettings.favoritesOnly ? 'fill-current' : ''
              }`}
            />
            <span className="tabular-nums md:hidden">찜({favoriteCount})</span>
            <span className="hidden tabular-nums md:inline">
              찜한 게임 ({favoriteCount})
            </span>
          </button>

          {/* 정렬 셀렉트 */}
          <div className="relative shrink-0">
            <select
              aria-label="정렬 기준"
              value={filterSettings.sortBy}
              onChange={(e) =>
                onUpdateFilters({ sortBy: e.target.value as SortOption })
              }
              className="h-8 cursor-pointer rounded-lg border border-[#E5E7EB] bg-white pr-6 pl-2 text-[11px] font-medium text-[#111827] outline-none focus:border-[#E60012] md:h-9 md:pr-8 md:pl-3 md:text-xs dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#F3F4F6] dark:focus:border-[#F87171]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Detailed Filter Rows */}
      <div
        className={`${
          mobileExpanded ? 'block' : 'hidden md:block'
        } divide-y divide-[#F3F4F6] border-t border-[#E5E7EB] dark:divide-[#21262D] dark:border-[#2A313C]`}
      >
        {/* Row 2: 정가 하한선 (핵심 양산형 필터) */}
        <div
          className={`flex flex-col gap-2.5 px-3.5 py-3 transition-opacity md:flex-row md:items-center md:justify-between md:px-4 ${
            cleanFilterEnabled ? '' : 'opacity-55'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
              정가 하한선
            </span>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F3F4F6] p-1 dark:bg-[#0D1117]">
              {ORIGINAL_PRICE_PRESETS.map((preset) => {
                const active = filterSettings.minOriginalPrice === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() =>
                      onUpdateFilters({ minOriginalPrice: preset.value })
                    }
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                      active
                        ? 'bg-[#111827] text-white shadow-xs dark:bg-[#F3F4F6] dark:text-[#111827]'
                        : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={priceInput}
                onChange={handlePriceInputChange}
                placeholder="직접 입력"
                aria-label="정가 하한선 직접 입력"
                className={`font-price h-8 w-24 rounded-lg border px-2.5 text-right text-xs outline-none transition-colors ${
                  isCustomPrice
                    ? 'border-[#E60012] bg-red-50/40 text-[#111827] dark:border-[#F87171] dark:bg-red-950/20 dark:text-white'
                    : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#111827] focus:border-[#E60012] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#F3F4F6]'
                }`}
              />
              <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                원 이상 (정가 기준)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex cursor-pointer items-center gap-1 self-start text-xs text-[#6B7280] transition-colors hover:text-[#111827] whitespace-nowrap md:self-auto dark:text-[#9CA3AF] dark:hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>필터 초기화</span>
          </button>
        </div>

        {/* Row 3: 할인율 & 최대 할인가 */}
        <div className="flex flex-col gap-3 px-3.5 py-3 lg:flex-row lg:items-center lg:gap-8 md:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
              최소 할인율
            </span>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F3F4F6] p-1 dark:bg-[#0D1117]">
              {DISCOUNT_RATE_PRESETS.map((preset) => {
                const active = filterSettings.minDiscountRate === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() =>
                      onUpdateFilters({ minDiscountRate: preset.value })
                    }
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                      active
                        ? 'bg-[#E60012] text-white shadow-xs'
                        : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 shrink-0 text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] lg:w-auto lg:pr-1">
              최대 할인가
            </span>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F3F4F6] p-1 dark:bg-[#0D1117]">
              {MAX_SALE_PRICE_PRESETS.map((preset) => {
                const active = filterSettings.maxSalePrice === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() =>
                      onUpdateFilters({ maxSalePrice: preset.value })
                    }
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                      active
                        ? 'bg-[#111827] text-white shadow-xs dark:bg-[#F3F4F6] dark:text-[#111827]'
                        : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Row 4: 제목 금지 키워드 블랙리스트 */}
        <div
          className={`px-3.5 py-3 transition-opacity md:px-4 ${
            cleanFilterEnabled ? '' : 'opacity-55'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setKeywordsOpen((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#111827] hover:text-[#E60012] dark:text-[#F3F4F6] dark:hover:text-[#F87171]"
            >
              <span>
                제목 금지 키워드 ({keywordBlacklist.length}개)
                {!cleanFilterEnabled && ' · 일시 해제됨'}
              </span>
              {keywordsOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-[#6B7280]" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[#6B7280]" />
              )}
            </button>

            <button
              type="button"
              onClick={onResetKeywords}
              className="cursor-pointer text-[11px] text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white"
            >
              기본 금지어 복원
            </button>
          </div>

          {keywordsOpen && (
            <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-1.5">
                {keywordBlacklist.length === 0 ? (
                  <span className="text-xs text-[#9CA3AF]">
                    등록된 금지 키워드가 없습니다.
                  </span>
                ) : (
                  keywordBlacklist.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-xs text-[#374151] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#D1D5DB]"
                    >
                      <span>{kw}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveKeyword(kw)}
                        aria-label={`금지어 '${kw}' 삭제`}
                        className="cursor-pointer rounded text-[#9CA3AF] hover:text-[#DC2626] dark:hover:text-[#F87171]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              <form
                onSubmit={handleAddKeywordSubmit}
                className="flex shrink-0 items-center gap-1.5"
              >
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  placeholder="금지어 추가..."
                  className="h-8 w-36 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 text-xs text-[#111827] placeholder-[#9CA3AF] outline-none focus:border-[#E60012] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#F3F4F6]"
                />
                <button
                  type="submit"
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#111827] px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#374151] whitespace-nowrap dark:bg-[#F3F4F6] dark:text-[#111827] dark:hover:bg-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>추가</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
