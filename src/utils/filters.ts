import {
  CleanSettingsBackup,
  EvaluatedGame,
  FilterSettings,
  HideReason,
  SaleGame,
  SalesDataset,
  SortOption,
} from '../types/game';

export const EXTRA_DEFAULT_KEYWORDS_V2: string[] = [
  'sexy',
  'dirty',
  '헨타이',
];

export const DEFAULT_KEYWORDS: string[] = [
  '퍼즐',
  '미소녀',
  '미소년',
  '훈남',
  '직소',
  '지그소',
  '슬라이딩',
  'Hentai',
  'Waifu',
  'Girls',
  '솔리테어',
  '스도쿠',
  ...EXTRA_DEFAULT_KEYWORDS_V2,
];

export const PUBLIC_SAFETY_EXCLUDE_KEYWORDS: string[] = [
  'hentai',
  '헨타이',
  'waifu',
  'sexy',
  '섹시',
  'dirty',
  'erotic',
  '에로',
  'porn',
  'nsfw',
  'nude',
  'nudity',
  'strip',
  '스트립',
  '야겜',
  '성인용',
  '18+',
  '음란',
  '비키니',
  '란제리',
  'panty',
  'ecchi',
  'fetish',
];

export function isPubliclySafeGame(game: SaleGame): boolean {
  const lower = game.title.toLowerCase();
  return !PUBLIC_SAFETY_EXCLUDE_KEYWORDS.some((kw) => lower.includes(kw));
}

const SWITCH_2_PATTERN = /switch\s*2|스위치\s*2/i;

export function isSwitch2Game(game: SaleGame): boolean {
  if (SWITCH_2_PATTERN.test(game.title)) return true;
  if (game.genres.some((g) => SWITCH_2_PATTERN.test(g))) return true;
  return false;
}

const GENERIC_PUBLISHERS = new Set([
  '',
  'nintendo eshop',
  '배급사 미상',
  '배급사 정보 없음',
  'unknown',
]);

export function isGenericPublisher(publisher: string): boolean {
  return GENERIC_PUBLISHERS.has(publisher.trim().toLowerCase());
}

export const DEFAULT_FILTER_SETTINGS: FilterSettings = {
  cleanFilterEnabled: true,
  minOriginalPrice: 10000,
  minDiscountRate: 0,
  maxSalePrice: 0,
  koreanOnly: false,
  favoritesOnly: false,
  sortBy: 'endingSoon',
};

export const ORIGINAL_PRICE_PRESETS = [
  { label: '전체', value: 0 },
  { label: '5,000원+', value: 5000 },
  { label: '10,000원+', value: 10000 },
  { label: '15,000원+', value: 15000 },
  { label: '30,000원+', value: 30000 },
];

export const DISCOUNT_RATE_PRESETS = [
  { label: '전체', value: 0 },
  { label: '30% 이상', value: 30 },
  { label: '50% 이상', value: 50 },
  { label: '70% 이상', value: 70 },
];

export const MAX_SALE_PRICE_PRESETS = [
  { label: '전체', value: 0 },
  { label: '5,000원 이하', value: 5000 },
  { label: '10,000원 이하', value: 10000 },
  { label: '30,000원 이하', value: 30000 },
];

export const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: '할인 마감 임박순 (D-day)', value: 'endingSoon' },
  { label: '할인율 높은순', value: 'discountDesc' },
  { label: '가격 높은순 (할인가)', value: 'salePriceDesc' },
  { label: '가격 낮은순 (할인가)', value: 'salePriceAsc' },
  { label: '정가 높은순 (대작 우선)', value: 'originalPriceDesc' },
];

export function formatKRW(amount: number): string {
  return `₩${Math.round(amount).toLocaleString('ko-KR')}`;
}

export function formatNumber(amount: number): string {
  return Math.round(amount).toLocaleString('ko-KR');
}

export function calculateDDay(saleEndDate: string): number {
  const parts = saleEndDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return 999;
  }
  const [year, month, day] = parts;
  const end = new Date(year, month - 1, day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = end.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatDDayLabel(dDay: number): string {
  if (dDay === 999) return '세일중';
  if (dDay < 0) return '마감됨';
  if (dDay === 0) return '오늘 마감';
  return `D-${dDay}`;
}

export function evaluateGame(
  game: SaleGame,
  filterSettings: FilterSettings,
  keywordBlacklist: string[],
  blockedPublishers: string[],
  hiddenGameIds: string[],
): EvaluatedGame {
  const dDay = calculateDDay(game.saleEndDate);

  if (filterSettings.cleanFilterEnabled === false) {
    return {
      game,
      dDay,
      reasons: [],
      isFilteredByCleanShield: false,
    };
  }

  const reasons: HideReason[] = [];

  // 1) 정가(originalPrice) 하한선 체크
  if (
    filterSettings.minOriginalPrice > 0 &&
    game.originalPrice < filterSettings.minOriginalPrice
  ) {
    reasons.push({
      type: 'minPrice',
      label: `정가 ${formatNumber(filterSettings.minOriginalPrice)}원 미만`,
    });
  }

  // 2) 제목 키워드 블랙리스트 (대소문자 구분 없음)
  const lowerTitle = game.title.toLowerCase();
  for (const rawKw of keywordBlacklist) {
    const kw = rawKw.trim();
    if (!kw) continue;
    if (lowerTitle.includes(kw.toLowerCase())) {
      reasons.push({
        type: 'keyword',
        label: `키워드 '${kw}'`,
        value: kw,
      });
      break;
    }
  }

  // 3) 차단된 배급사 체크 (대소문자/공백 무시, 공통 기본 표기인 Nintendo eShop은 전체 숨김 방지)
  const normalizedPub = game.publisher.trim().toLowerCase();
  if (
    !isGenericPublisher(game.publisher) &&
    blockedPublishers.some((p) => p.trim().toLowerCase() === normalizedPub)
  ) {
    reasons.push({
      type: 'publisher',
      label: '차단 배급사',
      value: game.publisher,
    });
  }

  // 4) 개별 차단 게임 체크
  if (hiddenGameIds.includes(game.id)) {
    reasons.push({
      type: 'hiddenGame',
      label: '차단된 게임',
      value: game.id,
    });
  }

  return {
    game,
    dDay,
    reasons,
    isFilteredByCleanShield: reasons.length > 0,
  };
}

export function sortEvaluatedGames(
  list: EvaluatedGame[],
  sortBy: SortOption,
): EvaluatedGame[] {
  const copy = [...list];
  copy.sort((a, b) => {
    switch (sortBy) {
      case 'endingSoon': {
        // 마감된 게임은 뒤로
        const aExpired = a.dDay < 0 ? 1 : 0;
        const bExpired = b.dDay < 0 ? 1 : 0;
        if (aExpired !== bExpired) return aExpired - bExpired;
        if (a.dDay !== b.dDay) return a.dDay - b.dDay;
        return b.game.discountRate - a.game.discountRate;
      }
      case 'discountDesc':
        if (b.game.discountRate !== a.game.discountRate) {
          return b.game.discountRate - a.game.discountRate;
        }
        return b.game.originalPrice - a.game.originalPrice;
      case 'originalPriceDesc':
        if (b.game.originalPrice !== a.game.originalPrice) {
          return b.game.originalPrice - a.game.originalPrice;
        }
        return b.game.discountRate - a.game.discountRate;
      case 'salePriceDesc':
        if (b.game.salePrice !== a.game.salePrice) {
          return b.game.salePrice - a.game.salePrice;
        }
        return b.game.originalPrice - a.game.originalPrice;
      case 'salePriceAsc':
        if (a.game.salePrice !== b.game.salePrice) {
          return a.game.salePrice - b.game.salePrice;
        }
        return b.game.originalPrice - a.game.originalPrice;
      default:
        return 0;
    }
  });
  return copy;
}

export function isValidSalesDataset(data: unknown): data is SalesDataset {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  if (typeof obj.updatedAt !== 'string' || !Array.isArray(obj.games)) {
    return false;
  }
  return obj.games.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const g = item as Record<string, unknown>;
    return (
      typeof g.id === 'string' &&
      typeof g.title === 'string' &&
      typeof g.publisher === 'string' &&
      typeof g.originalPrice === 'number' &&
      typeof g.salePrice === 'number' &&
      typeof g.discountRate === 'number' &&
      typeof g.saleEndDate === 'string' &&
      Array.isArray(g.genres) &&
      typeof g.koreanSupport === 'boolean' &&
      typeof g.thumbnail === 'string' &&
      typeof g.storeUrl === 'string'
    );
  });
}

export function isValidSettingsBackup(
  data: unknown,
): data is Partial<CleanSettingsBackup> {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  const hasArrayOrUndef = (val: unknown) =>
    val === undefined ||
    (Array.isArray(val) && val.every((x) => typeof x === 'string'));
  const hasEntriesOrUndef = (val: unknown) =>
    val === undefined ||
    (Array.isArray(val) &&
      val.every(
        (item) =>
          item !== null &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).id === 'string' &&
          typeof (item as Record<string, unknown>).title === 'string',
      ));

  const hasAtLeastOneField =
    Array.isArray(obj.blockedPublishers) ||
    Array.isArray(obj.keywordBlacklist) ||
    Array.isArray(obj.hiddenGameIds) ||
    Array.isArray(obj.blockedGameEntries) ||
    Array.isArray(obj.favoriteGameIds) ||
    (obj.filterSettings !== undefined &&
      obj.filterSettings !== null &&
      typeof obj.filterSettings === 'object');

  return (
    hasAtLeastOneField &&
    hasArrayOrUndef(obj.blockedPublishers) &&
    hasArrayOrUndef(obj.keywordBlacklist) &&
    hasArrayOrUndef(obj.hiddenGameIds) &&
    hasEntriesOrUndef(obj.blockedGameEntries) &&
    hasArrayOrUndef(obj.favoriteGameIds)
  );
}
