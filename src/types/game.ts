export interface SaleGame {
  id: string;
  title: string;
  publisher: string;
  originalPrice: number;
  salePrice: number;
  discountRate: number;
  saleEndDate: string; // YYYY-MM-DD
  genres: string[];
  koreanSupport: boolean;
  thumbnail: string;
  storeUrl: string;
}

export interface SalesDataset {
  updatedAt: string;
  games: SaleGame[];
}

export type SortOption =
  | 'endingSoon'
  | 'discountDesc'
  | 'salePriceDesc'
  | 'salePriceAsc'
  | 'originalPriceDesc';

export interface FilterSettings {
  cleanFilterEnabled: boolean; // 저품질 게임 제외 일괄 토글 (기본값 true)
  minOriginalPrice: number; // 0 = 전체, default 10000
  minDiscountRate: number; // 0, 30, 50, 70
  maxSalePrice: number; // 0 = 전체, 5000, 10000, 30000
  koreanOnly: boolean;
  favoritesOnly: boolean;
  sortBy: SortOption;
}

export interface HideReason {
  type: 'minPrice' | 'keyword' | 'publisher' | 'hiddenGame';
  label: string;
  value?: string; // keyword string, publisher name, or game id
}

export interface EvaluatedGame {
  game: SaleGame;
  dDay: number;
  reasons: HideReason[];
  isFilteredByCleanShield: boolean;
}

export interface BlockedGameEntry {
  id: string;
  title: string;
}

export interface CleanSettingsBackup {
  version: number;
  exportedAt: string;
  blockedPublishers: string[];
  keywordBlacklist: string[];
  hiddenGameIds: string[];
  blockedGameEntries?: BlockedGameEntry[];
  favoriteGameIds: string[];
  filterSettings: FilterSettings;
}

export type ThemeMode = 'light' | 'dark';

export type ViewMode = 'default' | 'grid3' | 'grid4';

export type DesktopColumns = 5 | 6 | 7 | 8 | 9 | 10;
