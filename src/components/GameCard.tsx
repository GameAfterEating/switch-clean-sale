import React from 'react';
import {
  Ban,
  ExternalLink,
  Heart,
  Lock,
  RotateCcw,
} from 'lucide-react';
import {
  DesktopColumns,
  EvaluatedGame,
  HideReason,
  ViewMode,
} from '../types/game';
import {
  formatDDayLabel,
  formatKRW,
  isSwitch2Game,
} from '../utils/filters';
import { GameCover } from './GameCover';

interface GameCardProps {
  item: EvaluatedGame;
  isFavorite: boolean;
  showAsHidden: boolean;
  isPendingBlocked?: boolean;
  isAdminUnlocked: boolean;
  viewMode?: ViewMode;
  isMobile?: boolean;
  desktopColumns?: DesktopColumns;
  onToggleFavorite: (gameId: string) => void;
  onUnblockPublisher: (publisher: string) => void;
  onHideGame: (gameId: string) => void;
  onUnhideGame: (gameId: string) => void;
  onRemoveKeyword: (keyword: string) => void;
  onLowerMinPrice: () => void;
}

type CardDensity = 'comfortable' | 'dense' | 'ultra';

export const GameCard: React.FC<GameCardProps> = ({
  item,
  isFavorite,
  showAsHidden,
  isPendingBlocked = false,
  isAdminUnlocked,
  viewMode = 'default',
  isMobile = false,
  desktopColumns = 6,
  onToggleFavorite,
  onUnblockPublisher,
  onHideGame,
  onUnhideGame,
  onRemoveKeyword,
  onLowerMinPrice,
}) => {
  const { game, dDay, reasons } = item;
  const isSwitch2 = isSwitch2Game(game);
  const isGameBlocked =
    isPendingBlocked || reasons.some((r) => r.type === 'hiddenGame');
  const isUrgent = dDay >= 0 && dDay <= 3;
  const isExpired = dDay < 0;
  const dDayLabel = formatDDayLabel(dDay);
  const safeStoreUrl = /^https?:\/\//i.test(game.storeUrl)
    ? game.storeUrl
    : `https://store.nintendo.co.kr/catalogsearch/result/?q=${encodeURIComponent(game.title)}`;

  const density: CardDensity = isMobile
    ? viewMode === 'grid4'
      ? 'ultra'
      : 'dense'
    : desktopColumns <= 6
      ? 'comfortable'
      : desktopColumns <= 8
        ? 'dense'
        : 'ultra';

  const isUltra = density === 'ultra';
  const isComfortable = density === 'comfortable';
  const showDDayBadge = !isUltra;
  const showKoreanTag =
    !isUltra && (isComfortable || (!isMobile && desktopColumns <= 7));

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

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-lg border transition-all duration-150 ${
        isPendingBlocked
          ? 'border-dashed border-neutral-300 bg-neutral-100/70 opacity-65 dark:border-[#374151] dark:bg-[#0D1117]/70'
          : showAsHidden
            ? 'border-dashed border-amber-400/70 bg-amber-50/40 opacity-75 hover:opacity-95 dark:border-amber-600/60 dark:bg-amber-950/15'
            : 'border-[#E5E7EB] bg-white hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:shadow-sm dark:border-[#2A313C] dark:bg-[#161B22] dark:hover:border-[#3E4856]'
      }`}
    >
      {/* Thumbnail 16:9 */}
      <a
        href={safeStoreUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={
          isPendingBlocked
            ? `${game.title} — 삭제됨 (새로고침 후 목록에서 제외)`
            : `${game.title} — ${dDayLabel} (${formatKRW(game.salePrice)})`
        }
        className="relative block aspect-video w-full overflow-hidden bg-neutral-900"
      >
        <div
          className={
            isPendingBlocked
              ? 'h-full w-full opacity-45 grayscale'
              : 'h-full w-full'
          }
        >
          <GameCover game={game} />
        </div>

        {/* Top-left compact badges: Switch 2 + Discount */}
        <div
          className={`absolute flex items-center ${
            isUltra
              ? 'top-1 left-1 gap-0.5'
              : isComfortable
                ? 'top-1.5 left-1.5 gap-1'
                : 'top-1 left-1 gap-0.5 sm:top-1.5 sm:left-1.5 sm:gap-1'
          }`}
        >
          {isSwitch2 && (
            <span
              className={`rounded bg-[#111827]/95 font-bold tracking-tight text-white shadow-sm ${
                isUltra
                  ? 'px-1 py-px text-[8px] leading-tight'
                  : isComfortable
                    ? 'px-1.5 py-0.5 text-[10px] leading-tight'
                    : 'px-1 py-0.5 text-[9px] leading-tight'
              }`}
            >
              {isUltra ? 'S2' : 'SW2'}
            </span>
          )}
          <span
            className={`font-price rounded font-semibold text-white shadow-sm ${
              showAsHidden ? 'bg-neutral-600' : 'bg-[#E60012]'
            } ${
              isUltra
                ? 'px-1 py-px text-[9px] leading-tight'
                : isComfortable
                  ? 'px-1.5 py-0.5 text-[11px] leading-tight'
                  : 'px-1 py-0.5 text-[10px] leading-tight'
            }`}
          >
            -{game.discountRate}%
          </span>
        </div>

        {/* Top-right D-Day badge (omitted on ultra-dense cards to preserve cover art) */}
        {showDDayBadge && (
          <span
            className={`font-price absolute rounded leading-tight font-semibold shadow-sm ${
              isComfortable
                ? 'top-1.5 right-1.5 px-1.5 py-0.5 text-[10px]'
                : 'top-1 right-1 px-1 py-0.5 text-[9px] sm:top-1.5 sm:right-1.5'
            } ${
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

        {showAsHidden && !isPendingBlocked && (
          <div className="pointer-events-none absolute inset-0 bg-neutral-950/25" />
        )}

        {isPendingBlocked && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-neutral-950/55 px-1 text-white">
            <span
              className={`inline-flex items-center gap-1 rounded bg-neutral-900/90 font-bold tracking-tight text-white shadow-sm ${
                isUltra
                  ? 'px-1.5 py-0.5 text-[9px]'
                  : isComfortable
                    ? 'px-2.5 py-1 text-xs'
                    : 'px-2 py-0.5 text-[10px]'
              }`}
            >
              <Ban className={isUltra ? 'h-2.5 w-2.5 shrink-0' : 'h-3 w-3 shrink-0'} />
              <span>삭제됨</span>
            </span>
            {isComfortable && (
              <span className="text-[10px] font-medium text-neutral-200/90">
                새로고침 후 제외
              </span>
            )}
          </div>
        )}
      </a>

      {/* Filter reason strip when previewing hidden games */}
      {showAsHidden && reasons.length > 0 && (
        <div
          className={`flex flex-wrap items-center gap-1 border-b border-amber-400/25 bg-amber-50/70 dark:border-amber-600/25 dark:bg-amber-950/25 ${
            isUltra ? 'px-1 py-1' : 'px-2 py-1'
          }`}
        >
          {reasons.slice(0, isUltra ? 1 : 2).map((reason, idx) => {
            const isLockedBlock =
              reason.type === 'hiddenGame' && !isAdminUnlocked;
            if (isLockedBlock) {
              return (
                <span
                  key={`${reason.type}-${idx}`}
                  title="관리자 모드에서만 차단을 해제할 수 있습니다"
                  className="inline-flex max-w-full items-center gap-0.5 truncate rounded border border-amber-500/40 bg-amber-100/70 px-1.5 py-px text-[9px] font-medium text-amber-900 dark:bg-amber-900/35 dark:text-amber-200"
                >
                  <Lock className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{reason.label}</span>
                </span>
              );
            }
            return (
              <button
                key={`${reason.type}-${idx}`}
                type="button"
                onClick={() => handleReasonRestore(reason)}
                title="클릭하여 이 필터 조건을 해제하거나 복구합니다"
                className="inline-flex max-w-full cursor-pointer items-center gap-0.5 truncate rounded border border-amber-500/40 bg-amber-100/80 px-1.5 py-px text-[9px] font-medium text-amber-900 transition-colors hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-800/60"
              >
                <RotateCcw className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">{reason.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Title & Price */}
      <a
        href={safeStoreUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={`${game.title} — ${dDayLabel}`}
        className={`flex flex-1 flex-col ${
          isUltra
            ? 'gap-0.5 p-1.5'
            : isComfortable
              ? 'gap-1.5 p-2.5'
              : 'gap-1 p-1.5 sm:p-2'
        }`}
      >
        <h3
          className={`line-clamp-2 font-semibold ${
            isPendingBlocked
              ? 'text-[#6B7280] line-through decoration-[#9CA3AF]/70 dark:text-[#6B7280]'
              : 'text-[#111827] dark:text-[#F3F4F6]'
          } ${
            isUltra
              ? 'min-h-[1.7rem] text-[10px] leading-tight sm:text-[10.5px]'
              : isComfortable
                ? 'min-h-[2.15rem] text-xs leading-snug'
                : 'min-h-[1.95rem] text-[11px] leading-tight'
          }`}
        >
          {game.title}
        </h3>

        <div className="mt-auto flex flex-col pt-0.5">
          {game.originalPrice > game.salePrice && (
            <span
              className={`font-price truncate text-[#9CA3AF] line-through dark:text-[#6B7280] ${
                isUltra
                  ? 'text-[9px] leading-tight'
                  : isComfortable
                    ? 'text-[11px] leading-tight'
                    : 'text-[10px] leading-tight'
              }`}
            >
              {formatKRW(game.originalPrice)}
            </span>
          )}
          <div className="flex items-baseline justify-between gap-1">
            <span
              className={`font-price truncate font-bold tracking-tight text-[#111827] dark:text-white ${
                isUltra
                  ? 'text-[10px] sm:text-[11px]'
                  : isComfortable
                    ? 'text-[13px]'
                    : 'text-[11px]'
              }`}
            >
              {formatKRW(game.salePrice)}
            </span>
            {showKoreanTag && (
              <span
                className={`hidden shrink-0 text-[10px] sm:inline ${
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
          isUltra ? 'h-6' : isComfortable ? 'h-8' : 'h-7'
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
            className={`${isUltra ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'} ${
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
              <RotateCcw className={isUltra ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'} />
            </button>
          ) : (
            <span
              title={
                isPendingBlocked
                  ? '삭제됨 (새로고침 후 목록에서 제외)'
                  : '관리자 모드에서만 차단 해제 가능'
              }
              className="flex h-full items-center justify-center text-[#9CA3AF] dark:text-[#6B7280]"
            >
              <Lock className={isUltra ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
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
            <Ban className={isUltra ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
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
          <ExternalLink className={isUltra ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
        </a>
      </div>
    </article>
  );
};
