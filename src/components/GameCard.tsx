import React from 'react';
import {
  Ban,
  ExternalLink,
  Heart,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { EvaluatedGame, HideReason, ViewMode } from '../types/game';
import {
  formatDDayLabel,
  formatKRW,
  isGenericPublisher,
  isSwitch2Game,
} from '../utils/filters';
import { GameCover } from './GameCover';

interface GameCardProps {
  item: EvaluatedGame;
  isFavorite: boolean;
  showAsHidden: boolean;
  isAdminUnlocked: boolean;
  viewMode?: ViewMode;
  isMobile?: boolean;
  onToggleFavorite: (gameId: string) => void;
  onUnblockPublisher: (publisher: string) => void;
  onHideGame: (gameId: string) => void;
  onUnhideGame: (gameId: string) => void;
  onRemoveKeyword: (keyword: string) => void;
  onLowerMinPrice: () => void;
}

export const GameCard: React.FC<GameCardProps> = ({
  item,
  isFavorite,
  showAsHidden,
  isAdminUnlocked,
  viewMode = 'default',
  isMobile = false,
  onToggleFavorite,
  onUnblockPublisher,
  onHideGame,
  onUnhideGame,
  onRemoveKeyword,
  onLowerMinPrice,
}) => {
  const { game, dDay, reasons } = item;
  const isSwitch2 = isSwitch2Game(game);
  const genericPublisher = isGenericPublisher(game.publisher);
  const isGameBlocked = reasons.some((r) => r.type === 'hiddenGame');
  const isUrgent = dDay >= 0 && dDay <= 3;
  const isExpired = dDay < 0;
  const dDayLabel = formatDDayLabel(dDay);
  const safeStoreUrl = /^https?:\/\//i.test(game.storeUrl)
    ? game.storeUrl
    : `https://store.nintendo.co.kr/catalogsearch/result/?q=${encodeURIComponent(game.title)}`;

  const handleReasonRestore = (reason: HideReason) => {
    if (reason.type === 'hiddenGame' && reason.value) {
      if (!isAdminUnlocked) return;
      onUnhideGame(reason.value);
    } else if (reason.type === 'publisher' && reason.value) {
      onUnblockPublisher(reason.value);
    } else if (reason.type === 'keyword' && reason.value) {
      onRemoveKeyword(reason.value);
    } else if (reason.type === 'minPrice') {
      onLowerMinPrice();
    }
  };

  // Compact 3-column or 4-column card layout (also used on mobile when viewMode is 'default')
  if (viewMode === 'grid3' || viewMode === 'grid4' || isMobile) {
    const isFourCol = viewMode === 'grid4';
    return (
      <article
        className={`group flex h-full flex-col overflow-hidden rounded-lg border transition-colors duration-150 ${
          showAsHidden
            ? 'border-dashed border-amber-400/70 bg-amber-50/40 opacity-75 dark:border-amber-600/60 dark:bg-amber-950/15'
            : 'border-[#E5E7EB] bg-white hover:border-[#CBD5E1] hover:shadow-sm dark:border-[#2A313C] dark:bg-[#161B22] dark:hover:border-[#3E4856]'
        }`}
      >
        {/* Tap thumbnail or title to open official store */}
        <a
          href={safeStoreUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`${game.title} — ${dDayLabel}`}
          className="flex flex-1 flex-col"
        >
          <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
            <GameCover game={game} />

            {/* Top-left compact badges: Switch 2 + Discount */}
            <div className="absolute top-1 left-1 flex items-center gap-0.5 sm:top-1.5 sm:left-1.5 sm:gap-1">
              {isSwitch2 && (
                <span
                  className={`rounded bg-[#111827]/95 font-bold tracking-tight text-white shadow-sm ${
                    isFourCol
                      ? 'px-1 py-px text-[8px] leading-tight sm:px-1 sm:text-[9px]'
                      : 'px-1 py-0.5 text-[9px] leading-tight sm:text-[10px]'
                  }`}
                >
                  {isFourCol ? 'S2' : 'SW2'}
                </span>
              )}
              <span
                className={`font-price rounded font-semibold text-white shadow-sm ${
                  showAsHidden ? 'bg-neutral-600' : 'bg-[#E60012]'
                } ${
                  isFourCol
                    ? 'px-1 py-px text-[9px] leading-tight sm:px-1.5 sm:text-[10px]'
                    : 'px-1.5 py-0.5 text-[10px] leading-tight sm:text-[11px]'
                }`}
              >
                -{game.discountRate}%
              </span>
            </div>

            {!isFourCol && (
              <span
                className={`font-price absolute top-1 right-1 rounded px-1 py-0.5 text-[9px] leading-tight font-semibold shadow-sm sm:top-1.5 sm:right-1.5 sm:text-[10px] ${
                  isExpired
                    ? 'bg-neutral-800/90 text-neutral-300'
                    : isUrgent
                      ? 'bg-[#D97706] text-white'
                      : 'bg-black/70 text-white'
                }`}
              >
                {dDayLabel}
              </span>
            )}

            {showAsHidden && (
              <div className="pointer-events-none absolute inset-0 bg-neutral-950/25" />
            )}
          </div>

          <div
            className={`flex flex-1 flex-col ${
              isFourCol ? 'gap-0.5 p-1.5 sm:p-2' : 'gap-1 p-1.5 sm:p-2.5'
            }`}
          >
            <h3
              className={`line-clamp-2 font-semibold leading-tight text-[#111827] dark:text-[#F3F4F6] ${
                isFourCol
                  ? 'min-h-[1.75rem] text-[10px] sm:min-h-[2rem] sm:text-[11px]'
                  : 'min-h-[2rem] text-[11px] sm:min-h-[2.2rem] sm:text-xs'
              }`}
            >
              {game.title}
            </h3>

            <div className="mt-auto flex items-baseline justify-between gap-1 pt-0.5">
              <span
                className={`font-price truncate font-bold tracking-tight text-[#111827] dark:text-white ${
                  isFourCol ? 'text-[10px] sm:text-[11px]' : 'text-[11px] sm:text-xs'
                }`}
              >
                {formatKRW(game.salePrice)}
              </span>
              {!isFourCol && (
                <span
                  className={`hidden truncate text-[10px] sm:inline ${
                    game.koreanSupport
                      ? 'font-medium text-[#059669] dark:text-[#34D399]'
                      : 'text-[#9CA3AF] dark:text-[#6B7280]'
                  }`}
                >
                  {game.koreanSupport ? '한글' : '비한글'}
                </span>
              )}
            </div>
          </div>
        </a>

        {/* Compact Icon-Only Bottom Action Bar */}
        <div
          className={`grid grid-cols-3 items-center divide-x divide-[#F3F4F6] border-t border-[#E5E7EB] dark:divide-[#21262D] dark:border-[#2A313C] ${
            isFourCol ? 'h-6 sm:h-7' : 'h-7 sm:h-8'
          }`}
        >
          <button
            type="button"
            onClick={() => onToggleFavorite(game.id)}
            aria-label={isFavorite ? '찜 해제' : '찜하기'}
            title={isFavorite ? '찜 해제' : '찜하기'}
            className={`flex h-full cursor-pointer items-center justify-center transition-colors ${
              isFavorite
                ? 'text-[#E60012] dark:text-[#F87171]'
                : 'text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2630]'
            }`}
          >
            <Heart
              className={`${isFourCol ? 'h-3 w-3' : 'h-3.5 w-3.5'} ${
                isFavorite ? 'fill-current' : ''
              }`}
            />
          </button>

          {isGameBlocked ? (
            isAdminUnlocked ? (
              <button
                type="button"
                onClick={() => onUnhideGame(game.id)}
                aria-label="차단 해제"
                title="차단 해제 (관리자)"
                className="flex h-full cursor-pointer items-center justify-center text-amber-700 hover:bg-amber-100/70 dark:text-amber-300 dark:hover:bg-amber-900/30"
              >
                <RotateCcw className={isFourCol ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
              </button>
            ) : (
              <span
                title="관리자 모드에서만 차단 해제 가능"
                className="flex h-full items-center justify-center text-[#9CA3AF] dark:text-[#6B7280]"
              >
                <Lock className={isFourCol ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
              </span>
            )
          ) : (
            <button
              type="button"
              onClick={() => onHideGame(game.id)}
              aria-label="이 게임 차단"
              title="이 게임 차단"
              className="flex h-full cursor-pointer items-center justify-center text-[#6B7280] hover:bg-red-50 hover:text-[#DC2626] dark:text-[#9CA3AF] dark:hover:bg-red-950/30 dark:hover:text-[#F87171]"
            >
              <Ban className={isFourCol ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
            </button>
          )}

          <a
            href={safeStoreUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${game.title} 스토어 열기`}
            title="스토어 열기"
            className="flex h-full items-center justify-center text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#E60012] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630] dark:hover:text-[#F87171]"
          >
            <ExternalLink className={isFourCol ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
          </a>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-xl border transition-all duration-150 ${
        showAsHidden
          ? 'border-dashed border-amber-400/70 bg-amber-50/40 opacity-70 hover:opacity-95 dark:border-amber-600/60 dark:bg-amber-950/15'
          : 'border-[#E5E7EB] bg-white hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:shadow-md dark:border-[#2A313C] dark:bg-[#161B22] dark:hover:border-[#3E4856]'
      }`}
    >
      {/* Thumbnail 16:9 */}
      <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
        <GameCover game={game} />

        {/* Top-Left Badges: Switch 2 + Discount % */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
          {isSwitch2 && (
            <span className="rounded-md border border-white/20 bg-[#111827]/95 px-1.5 py-0.5 text-[11px] font-bold tracking-tight text-white shadow-sm">
              Switch 2
            </span>
          )}
          <span
            className={`font-price rounded-md px-2 py-0.5 text-xs font-semibold text-white shadow-sm ${
              showAsHidden ? 'bg-neutral-600' : 'bg-[#E60012]'
            }`}
          >
            -{game.discountRate}%
          </span>
        </div>

        {/* D-Day Badge (Top-Right) */}
        <span
          className={`font-price absolute top-2.5 right-2.5 rounded-md px-2 py-0.5 text-[11px] font-semibold shadow-sm ${
            isExpired
              ? 'bg-neutral-800/90 text-neutral-300'
              : isUrgent
                ? 'bg-[#D97706] text-white'
                : 'bg-black/70 text-white backdrop-blur-[2px]'
          }`}
        >
          {dDayLabel}
        </span>

        {/* Hidden overlay tint */}
        {showAsHidden && (
          <div className="pointer-events-none absolute inset-0 bg-neutral-950/25" />
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        {/* Filter reason strip when previewing hidden games */}
        {showAsHidden && reasons.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
            {reasons.map((reason, idx) => {
              const isLockedBlock = reason.type === 'hiddenGame' && !isAdminUnlocked;
              if (isLockedBlock) {
                return (
                  <span
                    key={`${reason.type}-${idx}`}
                    title="관리자 모드에서만 차단을 해제할 수 있습니다"
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-100/70 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-900/35 dark:text-amber-200"
                  >
                    <Lock className="h-2.5 w-2.5 shrink-0" />
                    <span>{reason.label}</span>
                  </span>
                );
              }
              return (
                <button
                  key={`${reason.type}-${idx}`}
                  type="button"
                  onClick={() => handleReasonRestore(reason)}
                  title="클릭하여 이 필터 조건을 해제하거나 복구합니다"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-500/40 bg-amber-100/80 px-2 py-0.5 text-[11px] font-medium text-amber-900 transition-colors hover:bg-amber-200 dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-800/60"
                >
                  <RotateCcw className="h-2.5 w-2.5 shrink-0" />
                  <span>{reason.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Title */}
        <h3 className="line-clamp-2 min-h-[2.6rem] text-[15px] leading-snug font-semibold text-[#111827] dark:text-[#F3F4F6]">
          {game.title}
        </h3>

        {/* Clean unboxed metadata row */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          {!genericPublisher && (
            <>
              <span className="truncate max-w-[150px]" title={game.publisher}>
                {game.publisher}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span
            className={
              game.koreanSupport
                ? 'font-medium text-[#059669] dark:text-[#34D399]'
                : 'text-[#9CA3AF] dark:text-[#6B7280]'
            }
          >
            {game.koreanSupport ? '한국어 지원' : '한국어 미지원'}
          </span>
        </div>

        {/* Pricing */}
        <div className="mt-auto flex items-baseline justify-between gap-2 pt-1.5">
          <div className="flex items-baseline gap-2">
            <span className="font-price text-xs text-[#9CA3AF] line-through dark:text-[#6B7280]">
              {formatKRW(game.originalPrice)}
            </span>
            <span className="font-price text-[17px] font-bold tracking-tight text-[#111827] dark:text-white">
              {formatKRW(game.salePrice)}
            </span>
          </div>
          {game.saleEndDate.length >= 10 && (
            <span className="tabular-nums text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
              ~{game.saleEndDate.slice(5)}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="grid grid-cols-[auto_1fr_auto] items-center divide-x divide-[#F3F4F6] border-t border-[#E5E7EB] text-xs dark:divide-[#21262D] dark:border-[#2A313C]">
        {/* 찜하기 */}
        <button
          type="button"
          onClick={() => onToggleFavorite(game.id)}
          aria-label={isFavorite ? '찜 해제' : '찜하기'}
          title={isFavorite ? '찜 목록에서 제거' : '찜하기'}
          className={`flex h-9 cursor-pointer items-center justify-center px-3 transition-colors ${
            isFavorite
              ? 'text-[#E60012] dark:text-[#F87171]'
              : 'text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2630] dark:hover:text-white'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
        </button>

        {/* 개별 게임 차단 / (관리자 전용) 차단 해제 */}
        {isGameBlocked ? (
          isAdminUnlocked ? (
            <button
              type="button"
              onClick={() => onUnhideGame(game.id)}
              title="이 게임 차단 해제 (관리자)"
              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 px-2.5 font-medium text-amber-700 transition-colors hover:bg-amber-100/70 whitespace-nowrap dark:text-amber-300 dark:hover:bg-amber-900/30"
            >
              <RotateCcw className="h-3 w-3 shrink-0" />
              <span>차단 해제</span>
            </button>
          ) : (
            <span
              title="관리자 모드에서만 차단을 해제할 수 있습니다"
              className="flex h-9 items-center justify-center gap-1.5 px-2.5 font-medium text-[#9CA3AF] select-none whitespace-nowrap dark:text-[#6B7280]"
            >
              <Lock className="h-3 w-3 shrink-0" />
              <span>차단됨</span>
            </span>
          )
        ) : (
          <button
            type="button"
            onClick={() => onHideGame(game.id)}
            aria-label="이 게임 차단"
            title="클릭 시 이 게임을 차단하고 브라우저(localStorage)에 저장합니다"
            className="flex h-9 cursor-pointer items-center justify-center gap-1.5 px-2.5 text-[#6B7280] transition-colors hover:bg-red-50 hover:text-[#DC2626] whitespace-nowrap dark:text-[#9CA3AF] dark:hover:bg-red-950/30 dark:hover:text-[#F87171]"
          >
            <Ban className="h-3 w-3 shrink-0" />
            <span>게임 차단</span>
          </button>
        )}

        {/* 스토어 보기 */}
        <a
          href={safeStoreUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${game.title} 닌텐도 e숍에서 보기`}
          title="닌텐도 e숍 열기 (새 탭)"
          className="flex h-9 items-center justify-center gap-1 px-3 font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] hover:text-[#E60012] whitespace-nowrap dark:text-[#E5E7EB] dark:hover:bg-[#1F2630] dark:hover:text-[#F87171]"
        >
          <span>스토어</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      </div>
    </article>
  );
};
