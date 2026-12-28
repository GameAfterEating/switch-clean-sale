import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Sparkles, TrendingDown } from 'lucide-react';
import { EvaluatedGame } from '../types/game';
import { formatDDayLabel, formatKRW, isSwitch2Game } from '../utils/filters';

interface DealsBriefingSectionProps {
  cleanGames: EvaluatedGame[];
  hiddenCount: number;
  updatedAt: string;
}

export const DealsBriefingSection: React.FC<DealsBriefingSectionProps> = ({
  cleanGames,
  hiddenCount,
  updatedAt,
}) => {
  const [expanded, setExpanded] = useState(false);

  const briefing = useMemo(() => {
    if (cleanGames.length === 0) return null;

    const avgDiscount = Math.round(
      cleanGames.reduce((sum, item) => sum + item.game.discountRate, 0) /
        cleanGames.length,
    );
    const koreanCount = cleanGames.filter((item) => item.game.koreanSupport).length;
    const switch2Count = cleanGames.filter((item) => isSwitch2Game(item.game)).length;
    const endingSoon = cleanGames.filter(
      (item) => item.dDay >= 0 && item.dDay <= 3,
    );
    const highValueDrops = [...cleanGames]
      .filter((item) => item.game.originalPrice >= 30000 && item.game.discountRate >= 40)
      .sort((a, b) => b.game.discountRate - a.game.discountRate)
      .slice(0, 3);
    const urgentPicks = [...endingSoon]
      .sort((a, b) => b.game.originalPrice - a.game.originalPrice)
      .slice(0, 3);

    return {
      avgDiscount,
      koreanCount,
      switch2Count,
      endingSoonCount: endingSoon.length,
      highValueDrops,
      urgentPicks,
    };
  }, [cleanGames]);

  if (!briefing) return null;

  return (
    <section
      aria-label="오늘의 알짜딜 큐레이션 브리핑"
      className="rounded-xl border border-[#E5E7EB] bg-white dark:border-[#2A313C] dark:bg-[#161B22]"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F9FAFB] rounded-xl dark:hover:bg-[#1C222B]"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#E60012]" />
            <h2 className="text-xs font-bold text-[#111827] sm:text-sm dark:text-white">
              오늘의 알짜딜 브리핑
            </h2>
            <span className="text-[11px] text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
              평균 할인 -{briefing.avgDiscount}% · 마감 임박 {briefing.endingSoonCount}개 · Switch 2 {briefing.switch2Count}개
            </span>
          </div>
          <p className="mt-1 line-clamp-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            기준 시각 {updatedAt} · 정가 하한선과 금지어 필터로 저품질 중복 {hiddenCount.toLocaleString('ko-KR')}개를 덜어낸 한국어 지원 {briefing.koreanCount.toLocaleString('ko-KR')}개 포함 할인 요약
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
          <span className="hidden sm:inline">{expanded ? '접기' : '분석 보기'}</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="grid gap-4 border-t border-[#E5E7EB] px-4 py-4 md:grid-cols-2 dark:border-[#2A313C]">
          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#111827] dark:text-white">
              <TrendingDown className="h-3.5 w-3.5 text-[#E60012]" />
              <span>주목할 대형 타이틀 할인 (정가 3만 원↑ · 40%↑)</span>
            </h3>
            {briefing.highValueDrops.length === 0 ? (
              <p className="mt-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                현재 조건에 해당하는 대형 할인이 없습니다.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs">
                {briefing.highValueDrops.map((item) => {
                  const safeUrl = /^https?:\/\//i.test(item.game.storeUrl)
                    ? item.game.storeUrl
                    : `https://store.nintendo.co.kr/catalogsearch/result/?q=${encodeURIComponent(item.game.title)}`;
                  return (
                    <li
                      key={item.game.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#F9FAFB] px-3 py-2 dark:bg-[#0D1117]"
                    >
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate font-medium text-[#111827] hover:text-[#E60012] dark:text-[#F3F4F6] dark:hover:text-[#F87171]"
                      >
                        {item.game.title}
                      </a>
                      <span className="font-price shrink-0 font-semibold text-[#E60012] dark:text-[#F87171]">
                        -{item.game.discountRate}% · {formatKRW(item.game.salePrice)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#111827] dark:text-white">
              <Clock className="h-3.5 w-3.5 text-[#D97706]" />
              <span>곧 마감되는 알짜딜 (D-3 이내)</span>
            </h3>
            {briefing.urgentPicks.length === 0 ? (
              <p className="mt-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                3일 내 마감되는 알짜 할인이 없습니다.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs">
                {briefing.urgentPicks.map((item) => {
                  const safeUrl = /^https?:\/\//i.test(item.game.storeUrl)
                    ? item.game.storeUrl
                    : `https://store.nintendo.co.kr/catalogsearch/result/?q=${encodeURIComponent(item.game.title)}`;
                  return (
                    <li
                      key={item.game.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#F9FAFB] px-3 py-2 dark:bg-[#0D1117]"
                    >
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate font-medium text-[#111827] hover:text-[#E60012] dark:text-[#F3F4F6] dark:hover:text-[#F87171]"
                      >
                        {item.game.title}
                      </a>
                      <span className="font-price shrink-0 font-semibold text-[#D97706] dark:text-[#FBBF24]">
                        {formatDDayLabel(item.dDay)} · {formatKRW(item.game.salePrice)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <p className="text-[11px] leading-relaxed text-[#6B7280] md:col-span-2 dark:text-[#9CA3AF]">
            큐레이션 안내: 본 요약은 공개된 할인 가격 정보와 자체 필터링 기준을 바탕으로 자동 산출한 참고 자료입니다. 실제 결제 금액·한국어 지원 여부·할인 종료 시각은 반드시 이동한 공식 스토어 페이지에서 최종 확인해 주세요.
          </p>
        </div>
      )}
    </section>
  );
};
