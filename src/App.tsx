import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Grid2x2,
  Grid3x3,
  Info,
  LayoutGrid,
  Moon,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Tag,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  BlockManagerModal,
  BlockedGameRecord,
} from './components/BlockManagerModal';
import { DataExtractModal } from './components/DataExtractModal';
import { DealsBriefingSection } from './components/DealsBriefingSection';
import { FilterPanel } from './components/FilterPanel';
import { GameCard } from './components/GameCard';
import { InfiniteScrollSentinel } from './components/InfiniteScrollSentinel';
import { SAMPLE_SALES_DATA } from './data/sampleSales';
import { useIsMobile } from './hooks/useIsMobile';
import { useLocalStorage } from './hooks/useLocalStorage';
import {
  CleanSettingsBackup,
  DesktopColumns,
  FilterSettings,
  SalesDataset,
  ThemeMode,
  ViewMode,
} from './types/game';
import {
  DEFAULT_FILTER_SETTINGS,
  DEFAULT_KEYWORDS,
  EXTRA_DEFAULT_KEYWORDS_V2,
  evaluateGame,
  isGenericPublisher,
  isPubliclySafeGame,
  isValidSalesDataset,
  sortEvaluatedGames,
} from './utils/filters';
import {
  clearUploadedDataset,
  loadUploadedDataset,
  saveUploadedDataset,
} from './utils/salesStorage';

const STORAGE_KEYS = {
  theme: 'eshop_clean_theme',
  viewMode: 'eshop_clean_view_mode',
  desktopColumns: 'eshop_clean_desktop_columns',
  blockedPublishers: 'eshop_clean_blocked_publishers',
  keywordBlacklist: 'eshop_clean_keyword_blacklist',
  hiddenGameIds: 'eshop_clean_hidden_game_ids',
  blockedGamesText: 'eshop_clean_blocked_games_txt',
  favoriteGameIds: 'eshop_clean_favorite_game_ids',
  filterSettings: 'eshop_clean_filter_settings',
  keywordsV2Migrated: 'eshop_clean_keywords_v2_added',
};

const PAGE_SIZE = 60;
const DESKTOP_COLUMN_OPTIONS: readonly DesktopColumns[] = [5, 6, 7, 8, 9, 10];
const DESKTOP_GRID_CLASSES: Record<DesktopColumns, string> = {
  5: 'sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-2.5 lg:gap-3',
  6: 'sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 sm:gap-2.5 lg:gap-2.5',
  7: 'sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 sm:gap-2 lg:gap-2.5',
  8: 'sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 sm:gap-2 lg:gap-2',
  9: 'sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-9 sm:gap-2 lg:gap-2',
  10: 'sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-10 sm:gap-2 lg:gap-1.5',
};
const REMOTE_SALES_URL =
  'https://raw.githubusercontent.com/GameAfterEating/switch-clean-sale/main/public/sales.json';

const BLOCKED_ID_PATTERN = /^[A-Za-z0-9._-]{1,120}$/;

function sanitizeBlockTitle(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

function serializeBlockedEntriesClient(entries: BlockedGameRecord[]): string {
  if (entries.length === 0) return '';
  return (
    entries
      .map((entry) => (entry.title ? `${entry.id}\t${entry.title}` : entry.id))
      .join('\n') + '\n'
  );
}

function parseBlockedTextClient(rawText: string): BlockedGameRecord[] {
  const map = new Map<string, BlockedGameRecord>();
  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const tabIdx = line.indexOf('\t');
    const id = (tabIdx === -1 ? line : line.slice(0, tabIdx)).trim();
    const title = tabIdx === -1 ? '' : sanitizeBlockTitle(line.slice(tabIdx + 1));
    if (!BLOCKED_ID_PATTERN.test(id)) continue;
    if (!map.has(id)) {
      map.set(id, { id, title });
    }
  }
  return Array.from(map.values());
}

function readLocalBlockedEntries(fallbackIds: string[]): BlockedGameRecord[] {
  const map = new Map<string, BlockedGameRecord>();
  try {
    const storedText = window.localStorage.getItem(STORAGE_KEYS.blockedGamesText);
    if (storedText) {
      for (const entry of parseBlockedTextClient(storedText)) {
        map.set(entry.id, entry);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  for (const id of fallbackIds) {
    if (BLOCKED_ID_PATTERN.test(id) && !map.has(id)) {
      map.set(id, { id, title: '' });
    }
  }
  return Array.from(map.values());
}

function writeLocalBlockedText(entries: BlockedGameRecord[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.blockedGamesText,
      serializeBlockedEntriesClient(entries),
    );
  } catch {
    // Ignore storage quota errors
  }
}

interface ToastState {
  message: string;
  tone: 'success' | 'error';
  action?: {
    label: string;
    onClick: () => void;
  };
}

export default function App() {
  const [theme, setTheme] = useLocalStorage<ThemeMode>(
    STORAGE_KEYS.theme,
    'light',
  );
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useLocalStorage<ViewMode>(
    STORAGE_KEYS.viewMode,
    'default',
  );
  const [desktopColumns, setDesktopColumns] = useLocalStorage<DesktopColumns>(
    STORAGE_KEYS.desktopColumns,
    6,
  );
  const safeDesktopColumns: DesktopColumns = DESKTOP_COLUMN_OPTIONS.includes(
    desktopColumns,
  )
    ? desktopColumns
    : 6;
  const [blockedPublishers, setBlockedPublishers] = useLocalStorage<string[]>(
    STORAGE_KEYS.blockedPublishers,
    [],
  );
  const [keywordBlacklist, setKeywordBlacklist] = useLocalStorage<string[]>(
    STORAGE_KEYS.keywordBlacklist,
    DEFAULT_KEYWORDS,
  );
  const [hiddenGameIds, setHiddenGameIds] = useLocalStorage<string[]>(
    STORAGE_KEYS.hiddenGameIds,
    [],
  );
  const [favoriteGameIds, setFavoriteGameIds] = useLocalStorage<string[]>(
    STORAGE_KEYS.favoriteGameIds,
    [],
  );
  const [filterSettings, setFilterSettings] = useLocalStorage<FilterSettings>(
    STORAGE_KEYS.filterSettings,
    DEFAULT_FILTER_SETTINGS,
  );

  const [blockedGameEntries, setBlockedGameEntries] = useState<BlockedGameRecord[]>(
    () => readLocalBlockedEntries(hiddenGameIds),
  );
  const [dataset, setDataset] = useState<SalesDataset>(SAMPLE_SALES_DATA);
  const [dataSourceLabel, setDataSourceLabel] = useState<
    'sample' | 'live' | 'server' | 'server-shared' | 'upload'
  >('sample');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showHiddenGames, setShowHiddenGames] = useState<boolean>(false);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState<boolean>(false);
  const [isExtractModalOpen, setIsExtractModalOpen] = useState<boolean>(false);
  const [isInfoMenuOpen, setIsInfoMenuOpen] = useState<boolean>(false);
  const [adminToolsVisible, setAdminToolsVisible] = useState<boolean>(false);
  const [isScrolledPastFilter, setIsScrolledPastFilter] = useState<boolean>(false);
  const [isFloatingFilterOpen, setIsFloatingFilterOpen] = useState<boolean>(false);
  const [visibleCleanLimit, setVisibleCleanLimit] = useState<number>(PAGE_SIZE);
  const [visibleHiddenLimit, setVisibleHiddenLimit] = useState<number>(PAGE_SIZE);
  const [sessionBlockedIds, setSessionBlockedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  const sessionBlockedSet = useMemo(
    () => new Set(sessionBlockedIds),
    [sessionBlockedIds],
  );

  const blockedGamesRawText = useMemo(
    () => serializeBlockedEntriesClient(blockedGameEntries),
    [blockedGameEntries],
  );

  const salesFileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const inlineFilterRef = useRef<HTMLDivElement>(null);
  const infoMenuRef = useRef<HTMLDivElement>(null);
  const brandClickTimestampsRef = useRef<number[]>([]);

  // One-time merge of newly added default keywords ('sexy', 'dirty', '헨타이') for existing localStorage users
  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEYS.keywordsV2Migrated) === '1') {
        return;
      }
      setKeywordBlacklist((prev) => {
        const merged = [...prev];
        for (const kw of EXTRA_DEFAULT_KEYWORDS_V2) {
          if (!merged.some((existing) => existing.toLowerCase() === kw.toLowerCase())) {
            merged.push(kw);
          }
        }
        return merged;
      });
      window.localStorage.setItem(STORAGE_KEYS.keywordsV2Migrated, '1');
    } catch {
      // Ignore storage access errors
    }
  }, [setKeywordBlacklist]);

  // Clean up any accidentally saved generic placeholder publisher (e.g. 'Nintendo eShop')
  useEffect(() => {
    setBlockedPublishers((prev) => {
      const cleaned = prev.filter((p) => !isGenericPublisher(p));
      return cleaned.length === prev.length ? prev : cleaned;
    });
  }, [setBlockedPublishers]);

  // Sync blocked games mirror text into localStorage whenever hiddenGameIds changes
  useEffect(() => {
    setBlockedGameEntries((prev) => {
      const existingById = new Map(prev.map((e) => [e.id, e]));
      const next: BlockedGameRecord[] = [];
      let changed = prev.length !== hiddenGameIds.length;
      for (const id of hiddenGameIds) {
        if (!BLOCKED_ID_PATTERN.test(id)) continue;
        const found = existingById.get(id);
        if (found) {
          next.push(found);
        } else {
          changed = true;
          next.push({ id, title: '' });
        }
      }
      if (!changed) return prev;
      writeLocalBlockedText(next);
      return next;
    });
  }, [hiddenGameIds]);

  // Observe inline filter panel to collapse/show floating filter trigger when scrolled down
  useEffect(() => {
    const node = inlineFilterRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < 56;
        setIsScrolledPastFilter(scrolledPast);
        if (!scrolledPast) {
          setIsFloatingFilterOpen(false);
        }
      },
      {
        rootMargin: '-56px 0px 0px 0px',
        threshold: 0,
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Close floating filter drawer on Escape key
  useEffect(() => {
    if (!isFloatingFilterOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFloatingFilterOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFloatingFilterOpen]);

  // Close header info menu on outside click or Escape key
  useEffect(() => {
    if (!isInfoMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (infoMenuRef.current && !infoMenuRef.current.contains(e.target as Node)) {
        setIsInfoMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsInfoMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isInfoMenuOpen]);

  // Sync Tailwind dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const showToast = useCallback(
    (
      message: string,
      tone: 'success' | 'error' = 'success',
      action?: ToastState['action'],
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, tone, action });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3800);
    },
    [],
  );

  const loadRemoteOrSampleSales = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      try {
        const res = await fetch(REMOTE_SALES_URL, { cache: 'no-store' });
        if (res.ok) {
          const parsed: unknown = await res.json();
          if (!isCancelled() && isValidSalesDataset(parsed)) {
            setDataset(parsed);
            setDataSourceLabel('server');
            setUploadedFileName(null);
            return;
          }
        }
      } catch {
        // Ignore and try live KR price API next
      }

      try {
        const liveRes = await fetch('/api/sales/live', { cache: 'no-store' });
        const ct = liveRes.headers.get('content-type') || '';
        if (liveRes.ok && ct.includes('application/json')) {
          const payload = (await liveRes.json()) as {
            dataset?: unknown;
          };
          if (!isCancelled() && isValidSalesDataset(payload.dataset)) {
            setDataset(payload.dataset);
            setDataSourceLabel('live');
            setUploadedFileName(null);
            return;
          }
        }
      } catch {
        // Keep verified built-in snapshot when API is unreachable
      }

      if (!isCancelled()) {
        setDataset(SAMPLE_SALES_DATA);
        setDataSourceLabel('sample');
        setUploadedFileName(null);
      }
    },
    [],
  );

  // Initial load: fetch GitHub raw sales.json first, then fall back to server-shared / IndexedDB / live API / built-in snapshot
  useEffect(() => {
    let cancelled = false;
    async function loadInitialSales() {
      try {
        // 1) Remote GitHub raw sales.json (raw.githubusercontent.com returns text/plain, so parse JSON directly)
        try {
          const remoteRes = await fetch(REMOTE_SALES_URL, { cache: 'no-store' });
          if (remoteRes.ok) {
            const parsed: unknown = await remoteRes.json();
            if (!cancelled && isValidSalesDataset(parsed)) {
              setDataset(parsed);
              setDataSourceLabel('server');
              setUploadedFileName(null);
              return;
            }
          }
        } catch {
          // Fall through to server-shared or local backup
        }

        // 2) Server-shared uploaded file (cross-device sync)
        try {
          const sharedRes = await fetch('/api/sales/shared', { cache: 'no-store' });
          const ct = sharedRes.headers.get('content-type') || '';
          if (sharedRes.ok && ct.includes('application/json')) {
            const payload = (await sharedRes.json()) as {
              dataset?: unknown;
              fileName?: string;
            };
            if (!cancelled && isValidSalesDataset(payload.dataset)) {
              const name =
                typeof payload.fileName === 'string' && payload.fileName
                  ? payload.fileName
                  : 'sales.json';
              setDataset(payload.dataset);
              setDataSourceLabel('server-shared');
              setUploadedFileName(name);
              saveUploadedDataset(payload.dataset, name).catch(() => {});
              return;
            }
          }
        } catch {
          // Fall through to IndexedDB backup
        }

        // 3) Local IndexedDB fallback
        const stored = await loadUploadedDataset();
        if (!cancelled && stored) {
          setDataset(stored.dataset);
          setDataSourceLabel('upload');
          setUploadedFileName(stored.fileName);
          return;
        }

        // 4) Live KR Price API or embedded verified snapshot
        await loadRemoteOrSampleSales(() => cancelled);
      } finally {
        if (!cancelled) setIsLoadingInitial(false);
      }
    }
    loadInitialSales();
    return () => {
      cancelled = true;
    };
  }, [loadRemoteOrSampleSales]);

  // JSON file upload handler: save to server (/api/sales/shared) so PC & phone share the same list
  const handleSalesFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidSalesDataset(parsed)) {
        showToast(
          'JSON 스키마가 올바르지 않습니다. updatedAt과 games 배열을 확인해주세요.',
          'error',
        );
        return;
      }

      setDataset(parsed);
      setUploadedFileName(file.name);

      // Always save a local backup copy in IndexedDB too
      const localSavePromise = saveUploadedDataset(parsed, file.name).catch(() => {});

      try {
        const res = await fetch('/api/sales/shared', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'SwitchCleanSale',
          },
          body: JSON.stringify({
            fileName: file.name,
            dataset: parsed,
          }),
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const saved = (await res.json()) as { fileName?: string; count?: number };
          await localSavePromise;
          setDataSourceLabel('server-shared');
          setUploadedFileName(saved.fileName || file.name);
          const count = saved.count ?? parsed.games.length;
          showToast(
            `'${saved.fileName || file.name}' (${count.toLocaleString('ko-KR')}개)을 서버에 저장했습니다. 이제 다른 PC·스마트폰에서도 같은 목록이 보입니다.`,
          );
          return;
        }
      } catch {
        // Fallback to browser-only IndexedDB save when API server is unavailable
      }

      await localSavePromise;
      setDataSourceLabel('upload');
      showToast(
        `서버 저장에 연결되지 않아 이 브라우저에만 '${file.name}' (${parsed.games.length.toLocaleString('ko-KR')}개)을 저장했습니다.`,
        'error',
      );
    } catch {
      showToast('JSON 파일을 읽는 중 오류가 발생했습니다.', 'error');
    } finally {
      if (salesFileInputRef.current) salesFileInputRef.current.value = '';
    }
  };

  const handleClearUploadedFile = useCallback(async () => {
    const wasServerShared = dataSourceLabel === 'server-shared';
    if (wasServerShared) {
      try {
        await fetch('/api/sales/shared', {
          method: 'DELETE',
          headers: {
            'X-Requested-With': 'SwitchCleanSale',
          },
        });
      } catch {
        // Ignore delete errors and still clear local fallback
      }
    }
    try {
      await clearUploadedDataset();
    } catch {
      // Proceed to reload default catalog even if deletion failed
    }
    setIsLoadingInitial(true);
    try {
      await loadRemoteOrSampleSales();
      showToast(
        wasServerShared
          ? '서버에 공유된 JSON 파일을 해제하고 기본 목록으로 돌아갔습니다.'
          : '저장된 로컬 JSON 파일을 해제하고 기본 목록으로 돌아갔습니다.',
      );
    } finally {
      setIsLoadingInitial(false);
    }
  }, [dataSourceLabel, loadRemoteOrSampleSales, showToast]);

  const cleanFilterEnabled = filterSettings.cleanFilterEnabled ?? true;

  const hasAllDefaultKeywords = useMemo(
    () =>
      DEFAULT_KEYWORDS.every((dk) =>
        keywordBlacklist.some((k) => k.toLowerCase() === dk.toLowerCase()),
      ),
    [keywordBlacklist],
  );

  const isCleanShieldActive =
    cleanFilterEnabled &&
    filterSettings.minOriginalPrice >= 10000 &&
    hasAllDefaultKeywords;

  // Actions
  const handleToggleCleanShield = useCallback(() => {
    if (isCleanShieldActive) {
      setFilterSettings((prev) => ({
        ...prev,
        cleanFilterEnabled: false,
      }));
      showToast('저품질 게임 제외 필터를 잠시 해제했습니다. 전체 게임을 표시합니다.');
      return;
    }

    // One-click activation: turn shield ON, ensure >= 10,000원 floor, and restore missing default keywords (preserving custom keywords)
    setFilterSettings((prev) => ({
      ...prev,
      cleanFilterEnabled: true,
      minOriginalPrice: prev.minOriginalPrice < 10000 ? 10000 : prev.minOriginalPrice,
    }));
    setKeywordBlacklist((prev) => {
      const merged = [...prev];
      for (const dk of DEFAULT_KEYWORDS) {
        if (!merged.some((k) => k.toLowerCase() === dk.toLowerCase())) {
          merged.push(dk);
        }
      }
      return merged;
    });
    showToast('저품질 게임 제외 필터를 적용했습니다 (정가 10,000원↑ · 금지어 · 차단 목록).');
  }, [isCleanShieldActive, setFilterSettings, setKeywordBlacklist, showToast]);

  const handleUpdateFilters = useCallback(
    (patch: Partial<FilterSettings>) => {
      setFilterSettings((prev) => ({
        ...prev,
        ...patch,
        // 정가 하한선을 직접 조정하면 일시 해제 상태를 자동으로 다시 켬
        ...(patch.minOriginalPrice !== undefined
          ? { cleanFilterEnabled: true }
          : {}),
      }));
    },
    [setFilterSettings],
  );

  const handleResetFilters = useCallback(() => {
    setFilterSettings(DEFAULT_FILTER_SETTINGS);
    setSearchQuery('');
    showToast('검색어 및 일반 필터를 기본값으로 초기화했습니다.');
  }, [setFilterSettings, showToast]);

  const handleAddKeyword = useCallback(
    (rawKeyword: string): boolean => {
      const trimmed = rawKeyword.trim();
      if (!trimmed) return false;
      const exists = keywordBlacklist.some(
        (k) => k.toLowerCase() === trimmed.toLowerCase(),
      );
      if (exists) {
        showToast(`'${trimmed}' 키워드는 이미 등록되어 있습니다.`, 'error');
        return false;
      }
      setKeywordBlacklist((prev) => [...prev, trimmed]);
      setFilterSettings((prev) => ({ ...prev, cleanFilterEnabled: true }));
      showToast(`금지 키워드 '${trimmed}'을(를) 추가했습니다.`);
      return true;
    },
    [keywordBlacklist, setKeywordBlacklist, setFilterSettings, showToast],
  );

  const handleRemoveKeyword = useCallback(
    (keyword: string) => {
      setKeywordBlacklist((prev) => prev.filter((k) => k !== keyword));
      showToast(`금지 키워드 '${keyword}'을(를) 삭제했습니다.`);
    },
    [setKeywordBlacklist, showToast],
  );

  const handleResetKeywords = useCallback(() => {
    setKeywordBlacklist(DEFAULT_KEYWORDS);
    setFilterSettings((prev) => ({ ...prev, cleanFilterEnabled: true }));
    showToast(`금지 키워드를 기본 목록(${DEFAULT_KEYWORDS.length}개)으로 복원했습니다.`);
  }, [setKeywordBlacklist, setFilterSettings, showToast]);

  const handleUnblockPublisher = useCallback(
    (publisher: string) => {
      const normalized = publisher.trim().toLowerCase();
      setBlockedPublishers((prev) =>
        prev.filter((p) => p.trim().toLowerCase() !== normalized),
      );
      showToast(`'${publisher}' 배급사 차단을 해제했습니다.`);
    },
    [setBlockedPublishers, showToast],
  );

  const handleBlockPublisher = useCallback(
    (publisher: string) => {
      const trimmed = publisher.trim();
      if (isGenericPublisher(trimmed)) {
        showToast(
          '현재 데이터에 개별 배급사 정보가 없는 게임(공통 표기)이라 배급사 단위 차단이 제한됩니다. [숨김] 버튼이나 금지 키워드를 사용해 주세요.',
          'error',
        );
        return;
      }
      const normalized = trimmed.toLowerCase();
      let alreadyBlocked = false;
      setBlockedPublishers((prev) => {
        if (prev.some((p) => p.trim().toLowerCase() === normalized)) {
          alreadyBlocked = true;
          return prev;
        }
        return [...prev, trimmed];
      });
      if (alreadyBlocked) return;
      setFilterSettings((prev) => ({ ...prev, cleanFilterEnabled: true }));
      showToast(`'${trimmed}' 배급사의 모든 게임을 숨기고 브라우저에 저장했습니다.`, 'success', {
        label: '실행 취소',
        onClick: () => handleUnblockPublisher(trimmed),
      });
    },
    [setBlockedPublishers, setFilterSettings, showToast, handleUnblockPublisher],
  );

  // Secret unlock: click '스위치 알짜딜' 10 times within 4 seconds to reveal/hide admin tools
  const handleBrandClick = useCallback(() => {
    const now = Date.now();
    const recent = brandClickTimestampsRef.current.filter((ts) => now - ts <= 4000);
    recent.push(now);
    brandClickTimestampsRef.current = recent;

    if (recent.length >= 10) {
      brandClickTimestampsRef.current = [];
      setAdminToolsVisible((prev) => {
        const next = !prev;
        if (!next) {
          setIsBlockModalOpen(false);
        }
        showToast(
          next
            ? '관리자 모드가 활성화되었습니다. (차단 해제 · 차단 관리 · JSON 불러오기 · 추출 도우미)'
            : '관리자 모드를 종료하고 관리 버튼을 숨겼습니다.',
        );
        return next;
      });
    }
  }, [showToast]);

  const handleUnhideGame = useCallback(
    (gameId: string) => {
      if (!adminToolsVisible) {
        showToast(
          '관리자 모드(스위치 알짜딜 10회 연속 클릭)에서만 차단을 해제할 수 있습니다.',
          'error',
        );
        return;
      }

      setHiddenGameIds((prev) => prev.filter((id) => id !== gameId));
      setSessionBlockedIds((prev) => prev.filter((id) => id !== gameId));
      setBlockedGameEntries((prev) => {
        const next = prev.filter((entry) => entry.id !== gameId);
        writeLocalBlockedText(next);
        return next;
      });

      showToast('차단된 게임을 목록에 복구했습니다.');
    },
    [adminToolsVisible, setHiddenGameIds, showToast],
  );

  const handleHideGame = useCallback(
    (gameId: string) => {
      if (!BLOCKED_ID_PATTERN.test(gameId)) return;
      if (hiddenGameIds.includes(gameId)) return;
      const target = dataset.games.find((g) => g.id === gameId);
      const cleanTitle = sanitizeBlockTitle(target ? target.title : '');

      setHiddenGameIds((prev) => (prev.includes(gameId) ? prev : [...prev, gameId]));
      setSessionBlockedIds((prev) =>
        prev.includes(gameId) ? prev : [...prev, gameId],
      );
      setBlockedGameEntries((prev) => {
        if (prev.some((e) => e.id === gameId)) return prev;
        const next = [...prev, { id: gameId, title: cleanTitle }];
        writeLocalBlockedText(next);
        return next;
      });
      setFilterSettings((prev) =>
        prev.cleanFilterEnabled ? prev : { ...prev, cleanFilterEnabled: true },
      );

      showToast(
        `'${cleanTitle || '선택한 게임'}'을(를) 차단했습니다. 새로고침 후 목록에서 제외됩니다.`,
        'success',
        adminToolsVisible
          ? {
              label: '실행 취소',
              onClick: () => handleUnhideGame(gameId),
            }
          : undefined,
      );
    },
    [
      adminToolsVisible,
      hiddenGameIds,
      dataset.games,
      setHiddenGameIds,
      setFilterSettings,
      showToast,
      handleUnhideGame,
    ],
  );

  const handleToggleFavorite = useCallback(
    (gameId: string) => {
      setFavoriteGameIds((prev) =>
        prev.includes(gameId)
          ? prev.filter((id) => id !== gameId)
          : [...prev, gameId],
      );
    },
    [setFavoriteGameIds],
  );

  const handleClearHiddenGames = useCallback(() => {
    if (!adminToolsVisible) {
      showToast(
        '관리자 모드(스위치 알짜딜 10회 연속 클릭)에서만 차단을 해제할 수 있습니다.',
        'error',
      );
      return;
    }

    setHiddenGameIds([]);
    setSessionBlockedIds([]);
    setBlockedGameEntries([]);
    writeLocalBlockedText([]);
    showToast('차단된 게임을 모두 해제했습니다.');
  }, [adminToolsVisible, setHiddenGameIds, showToast]);

  const handleImportSettings = useCallback(
    (
      backup: Partial<CleanSettingsBackup>,
      options?: { merge?: boolean },
    ) => {
      const merge = Boolean(options?.merge);
      const uniqueStrings = (items: string[]) => Array.from(new Set(items));

      if (backup.blockedPublishers) {
        const cleaned = backup.blockedPublishers.filter(
          (p) => !isGenericPublisher(p),
        );
        setBlockedPublishers((prev) =>
          merge ? uniqueStrings([...prev, ...cleaned]) : uniqueStrings(cleaned),
        );
      }

      if (backup.keywordBlacklist) {
        setKeywordBlacklist((prev) => {
          if (!merge) return uniqueStrings(backup.keywordBlacklist ?? []);
          const next = [...prev];
          for (const kw of backup.keywordBlacklist ?? []) {
            if (!next.some((existing) => existing.toLowerCase() === kw.toLowerCase())) {
              next.push(kw);
            }
          }
          return next;
        });
      }

      if (backup.hiddenGameIds || backup.blockedGameEntries) {
        const incomingTitleById = new Map<string, string>();
        for (const entry of backup.blockedGameEntries ?? []) {
          if (BLOCKED_ID_PATTERN.test(entry.id) && entry.title) {
            incomingTitleById.set(entry.id, sanitizeBlockTitle(entry.title));
          }
        }
        const incomingIds = uniqueStrings([
          ...(backup.hiddenGameIds ?? []),
          ...(backup.blockedGameEntries ?? []).map((e) => e.id),
        ]).filter((id) => BLOCKED_ID_PATTERN.test(id));

        const nextIds = merge
          ? uniqueStrings([...hiddenGameIds, ...incomingIds])
          : incomingIds;

        setHiddenGameIds(nextIds);
        setSessionBlockedIds([]);
        setBlockedGameEntries((prev) => {
          const prevTitleById = new Map(prev.map((e) => [e.id, e.title]));
          const importedEntries = nextIds.map((id) => {
            const incomingTitle = incomingTitleById.get(id);
            const prevTitle = prevTitleById.get(id);
            const catalogTitle = dataset.games.find((g) => g.id === id)?.title;
            return {
              id,
              title: sanitizeBlockTitle(
                incomingTitle || prevTitle || catalogTitle || '',
              ),
            };
          });
          writeLocalBlockedText(importedEntries);
          return importedEntries;
        });
      }

      if (backup.favoriteGameIds) {
        setFavoriteGameIds((prev) =>
          merge
            ? uniqueStrings([...prev, ...(backup.favoriteGameIds ?? [])])
            : uniqueStrings(backup.favoriteGameIds ?? []),
        );
      }

      if (backup.filterSettings && !merge) {
        setFilterSettings({
          ...DEFAULT_FILTER_SETTINGS,
          ...backup.filterSettings,
        });
      }
    },
    [
      dataset.games,
      hiddenGameIds,
      setBlockedPublishers,
      setKeywordBlacklist,
      setHiddenGameIds,
      setFavoriteGameIds,
      setFilterSettings,
    ],
  );

  const handleResetAllCleanRules = useCallback(() => {
    if (!adminToolsVisible) {
      showToast(
        '관리자 모드(스위치 알짜딜 10회 연속 클릭)에서만 초기화할 수 있습니다.',
        'error',
      );
      return;
    }
    setBlockedPublishers([]);
    setHiddenGameIds([]);
    setSessionBlockedIds([]);
    setBlockedGameEntries([]);
    writeLocalBlockedText([]);
    setKeywordBlacklist(DEFAULT_KEYWORDS);
    setFilterSettings(DEFAULT_FILTER_SETTINGS);
    showToast('차단 규칙과 필터 설정을 기본값으로 초기화했습니다.');
  }, [
    adminToolsVisible,
    setBlockedPublishers,
    setHiddenGameIds,
    setKeywordBlacklist,
    setFilterSettings,
    showToast,
  ]);

  const handleLowerMinPrice = useCallback(() => {
    setFilterSettings((prev) => ({ ...prev, minOriginalPrice: 0 }));
    showToast('정가 하한선을 전체(제한 없음)로 변경했습니다.');
  }, [setFilterSettings, showToast]);

  // Always exclude adult/NSFW titles from public views (including hidden preview)
  const safeCatalogGames = useMemo(
    () => dataset.games.filter(isPubliclySafeGame),
    [dataset.games],
  );

  // Evaluate 4-layer clean shield across safe dataset
  const {
    cleanGames,
    cleanHiddenGames,
    visibleCleanGames,
    visibleHiddenGames,
    hasGeneralFilterActive,
  } = useMemo(() => {
    const effectiveHiddenGameIds =
      sessionBlockedSet.size === 0
        ? hiddenGameIds
        : hiddenGameIds.filter((id) => !sessionBlockedSet.has(id));

    const evaluated = safeCatalogGames.map((game) =>
      evaluateGame(
        game,
        filterSettings,
        keywordBlacklist,
        blockedPublishers,
        effectiveHiddenGameIds,
      ),
    );

    const allClean = evaluated.filter((item) => !item.isFilteredByCleanShield);
    const allHidden = evaluated.filter((item) => item.isFilteredByCleanShield);

    const q = searchQuery.trim().toLowerCase();
    const matchesGeneral = (item: (typeof evaluated)[number]) => {
      if (q) {
        const hitTitle = item.game.title.toLowerCase().includes(q);
        const hitPub = item.game.publisher.toLowerCase().includes(q);
        if (!hitTitle && !hitPub) return false;
      }
      if (
        filterSettings.minDiscountRate > 0 &&
        item.game.discountRate < filterSettings.minDiscountRate
      ) {
        return false;
      }
      if (
        filterSettings.maxSalePrice > 0 &&
        item.game.salePrice > filterSettings.maxSalePrice
      ) {
        return false;
      }
      if (filterSettings.koreanOnly && !item.game.koreanSupport) {
        return false;
      }
      if (
        filterSettings.favoritesOnly &&
        !favoriteGameIds.includes(item.game.id)
      ) {
        return false;
      }
      return true;
    };

    const filteredClean = sortEvaluatedGames(
      allClean.filter(matchesGeneral),
      filterSettings.sortBy,
    );
    const filteredHidden = sortEvaluatedGames(
      allHidden.filter(matchesGeneral),
      filterSettings.sortBy,
    );

    const generalActive =
      q.length > 0 ||
      filterSettings.minDiscountRate > 0 ||
      filterSettings.maxSalePrice > 0 ||
      filterSettings.koreanOnly ||
      filterSettings.favoritesOnly;

    return {
      cleanGames: allClean,
      cleanHiddenGames: allHidden,
      visibleCleanGames: filteredClean,
      visibleHiddenGames: filteredHidden,
      hasGeneralFilterActive: generalActive,
    };
  }, [
    safeCatalogGames,
    filterSettings,
    keywordBlacklist,
    blockedPublishers,
    hiddenGameIds,
    sessionBlockedSet,
    searchQuery,
    favoriteGameIds,
  ]);

  useEffect(() => {
    setVisibleCleanLimit(PAGE_SIZE);
    setVisibleHiddenLimit(PAGE_SIZE);
  }, [
    dataset,
    filterSettings,
    keywordBlacklist,
    blockedPublishers,
    searchQuery,
  ]);

  const handleLoadMoreClean = useCallback(() => {
    setVisibleCleanLimit((prev) => prev + PAGE_SIZE);
  }, []);

  const handleLoadMoreHidden = useCallback(() => {
    setVisibleHiddenLimit((prev) => prev + PAGE_SIZE);
  }, []);

  const totalCount = safeCatalogGames.length;
  const hiddenCount = cleanHiddenGames.length;
  const cleanCount = cleanGames.length;
  const managedBlockCount = blockedPublishers.length + hiddenGameIds.length;
  const mobileGridBaseClass =
    viewMode === 'grid4' ? 'grid-cols-4 gap-1.5' : 'grid-cols-3 gap-1.5';
  const gridContainerClass = `grid ${mobileGridBaseClass} ${DESKTOP_GRID_CLASSES[safeDesktopColumns]}`;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111827] transition-colors duration-200 dark:bg-[#0D1117] dark:text-[#F3F4F6]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm dark:border-[#2A313C] dark:bg-[#161B22]/95">
        <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-4 px-3 sm:px-6">
          {/* Brand (10 clicks within 4s unlocks hidden admin buttons) */}
          <div
            onClick={handleBrandClick}
            className="flex items-center gap-2.5 min-w-0 select-none"
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#111827] text-white dark:bg-[#F3F4F6] dark:text-[#111827]"
              aria-hidden="true"
            >
              <Tag className="h-3.5 w-3.5" />
            </span>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <h1 className="text-[17px] font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0 dark:text-white">
                스위치 알짜딜
              </h1>
              <span className="hidden text-[11px] font-medium text-[#6B7280] whitespace-nowrap sm:inline dark:text-[#9CA3AF]">
                비공식 큐레이션
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={salesFileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleSalesFileUpload}
              className="hidden"
            />
            {adminToolsVisible && (
              <>
                <button
                  type="button"
                  onClick={() => salesFileInputRef.current?.click()}
                  className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] whitespace-nowrap shrink-0 sm:px-3 dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#E5E7EB] dark:hover:bg-[#1F2630]"
                >
                  <FileJson className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                  <span className="hidden sm:inline">JSON 파일 불러오기</span>
                  <span className="sm:hidden">JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsBlockModalOpen(true)}
                  className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg bg-[#111827] px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#374151] whitespace-nowrap shrink-0 sm:px-3 dark:bg-[#F3F4F6] dark:text-[#111827] dark:hover:bg-white"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>차단 관리</span>
                  {managedBlockCount > 0 && (
                    <span className="tabular-nums text-white/80 dark:text-[#111827]/75">
                      ({managedBlockCount})
                    </span>
                  )}
                </button>
              </>
            )}

            {/* Always-reachable Policy & Info Dropdown */}
            <div ref={infoMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsInfoMenuOpen((prev) => !prev)}
                aria-expanded={isInfoMenuOpen}
                aria-haspopup="menu"
                aria-label="사이트 안내 및 개인정보처리방침"
                className={`inline-flex h-8.5 cursor-pointer items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-2.5 ${
                  isInfoMenuOpen
                    ? 'border-[#111827] bg-[#111827] text-white dark:border-[#F3F4F6] dark:bg-[#F3F4F6] dark:text-[#111827]'
                    : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630] dark:hover:text-white'
                }`}
              >
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span>안내</span>
              </button>

              {isInfoMenuOpen && (
                <div
                  role="menu"
                  aria-label="사이트 안내 및 정책 메뉴"
                  className="absolute right-0 mt-2 w-48 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white py-1 shadow-lg dark:border-[#2A313C] dark:bg-[#161B22]"
                >
                  <a
                    role="menuitem"
                    href="/about.html"
                    onClick={() => setIsInfoMenuOpen(false)}
                    className="block px-3.5 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630] dark:hover:text-white"
                  >
                    사이트 소개
                  </a>
                  <a
                    role="menuitem"
                    href="/privacy.html"
                    onClick={() => setIsInfoMenuOpen(false)}
                    className="block px-3.5 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F3F4F6] hover:text-[#E60012] dark:text-white dark:hover:bg-[#1F2630] dark:hover:text-[#F87171]"
                  >
                    개인정보처리방침
                  </a>
                  <a
                    role="menuitem"
                    href="/terms.html"
                    onClick={() => setIsInfoMenuOpen(false)}
                    className="block px-3.5 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630] dark:hover:text-white"
                  >
                    이용약관 · 저작권 안내
                  </a>
                  <a
                    role="menuitem"
                    href="/contact.html"
                    onClick={() => setIsInfoMenuOpen(false)}
                    className="block px-3.5 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630] dark:hover:text-white"
                  >
                    문의 · 권리 요청
                  </a>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
              }
              aria-label={
                theme === 'light' ? '다크 모드로 전환' : '라이트 모드로 전환'
              }
              title={theme === 'light' ? '다크 모드' : '라이트 모드'}
              className="inline-flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] shrink-0 dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630] dark:hover:text-white"
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1680px] space-y-4 px-3 py-4 sm:px-6 md:space-y-5 md:py-6">
        {/* Summary Bar */}
        <section
          aria-label="필터링 요약"
          className="flex flex-col gap-3 border-b border-[#E5E7EB] pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-[#2A313C]"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm">
            <span className="text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
              마지막 업데이트 {dataset.updatedAt}
              {dataSourceLabel === 'live' && ' · 실시간 가격'}
              {dataSourceLabel === 'sample' && ' · 검증 가격'}
              {dataSourceLabel === 'server' && ' · 최신 데이터'}
              {dataSourceLabel === 'server-shared' &&
                ` · 서버 공유됨${uploadedFileName ? ` (${uploadedFileName})` : ''}`}
              {dataSourceLabel === 'upload' &&
                ` · 이 브라우저 저장됨${uploadedFileName ? ` (${uploadedFileName})` : ''}`}
            </span>
            {(dataSourceLabel === 'upload' || dataSourceLabel === 'server-shared') && (
              <button
                type="button"
                onClick={handleClearUploadedFile}
                title="저장된 JSON 파일을 해제하고 기본 목록으로 복귀"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 text-xs font-medium text-[#6B7280] transition-colors hover:border-[#E60012] hover:text-[#E60012] whitespace-nowrap shrink-0 dark:border-[#2A313C] dark:bg-[#161B22] dark:text-[#9CA3AF] dark:hover:border-[#F87171] dark:hover:text-[#F87171]"
              >
                <X className="h-3 w-3 shrink-0" />
                <span>파일 해제</span>
              </button>
            )}
            {adminToolsVisible && (
              <button
                type="button"
                onClick={() => setIsExtractModalOpen(true)}
                title="전체 세일 목록 JSON 추출 가이드"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#111827] hover:text-[#111827] whitespace-nowrap shrink-0 dark:border-[#374151] dark:bg-[#161B22] dark:text-[#D1D5DB] dark:hover:border-[#9CA3AF] dark:hover:text-white"
              >
                <Download className="h-3 w-3 shrink-0" />
                <span>전체 추출 도우미</span>
              </button>
            )}
            <span className="hidden text-[#D1D5DB] sm:inline dark:text-[#374151]" aria-hidden="true">
              |
            </span>
            <p className="text-sm font-medium text-[#374151] tabular-nums dark:text-[#D1D5DB]">
              전체 세일{' '}
              <strong className="font-bold text-[#111827] dark:text-white">
                {totalCount}개
              </strong>{' '}
              중{' '}
              <strong className="font-bold text-[#D97706] dark:text-[#FBBF24]">
                {hiddenCount}개
              </strong>{' '}
              양산형 숨김 → 알짜 게임{' '}
              <strong className="font-bold text-[#E60012] dark:text-[#F87171]">
                {cleanCount}개
              </strong>{' '}
              표시
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start lg:justify-end">
            {/* Mobile Grid Density Switcher (Default / 3 cols / 4 cols) */}
            <div
              role="group"
              aria-label="모바일 보기 방식 선택"
              className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-white p-0.5 sm:hidden dark:border-[#2A313C] dark:bg-[#161B22]"
            >
              {(
                [
                  { id: 'default', label: '기본', icon: LayoutGrid },
                  { id: 'grid3', label: '3열', icon: Grid2x2 },
                  { id: 'grid4', label: '4열', icon: Grid3x3 },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = viewMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setViewMode(opt.id)}
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#111827] text-white dark:bg-[#F3F4F6] dark:text-[#111827]'
                        : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Grid Column Selector (5~10 columns) */}
            <label className="hidden h-8 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#374151] transition-colors focus-within:border-[#E60012] sm:inline-flex dark:border-[#2A313C] dark:bg-[#161B22] dark:text-[#D1D5DB] dark:focus-within:border-[#F87171]">
              <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#6B7280] dark:text-[#9CA3AF]" />
              <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                배열
              </span>
              <select
                aria-label="데스크톱 그리드 열 수 선택"
                value={safeDesktopColumns}
                onChange={(e) =>
                  setDesktopColumns(Number(e.target.value) as DesktopColumns)
                }
                className="h-full cursor-pointer bg-transparent pr-1 text-xs font-semibold text-[#111827] outline-none tabular-nums dark:bg-[#161B22] dark:text-[#F3F4F6]"
              >
                {DESKTOP_COLUMN_OPTIONS.map((cols) => (
                  <option key={cols} value={cols}>
                    {cols}열
                  </option>
                ))}
              </select>
            </label>

            {/* Toggle Switch: Show Filtered/Hidden Games */}
            <button
              type="button"
              role="switch"
              aria-checked={showHiddenGames}
              onClick={() => setShowHiddenGames((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  showHiddenGames
                    ? 'bg-[#D97706]'
                    : 'bg-[#D1D5DB] dark:bg-[#374151]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    showHiddenGames ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#374151] tabular-nums dark:text-[#D1D5DB]">
                {showHiddenGames ? (
                  <Eye className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FBBF24]" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                )}
                <span>숨김 {hiddenCount}개 보기</span>
              </span>
            </button>
          </div>
        </section>

        {/* Original editorial deals briefing */}
        {!isLoadingInitial && (
          <DealsBriefingSection
            cleanGames={cleanGames}
            hiddenCount={hiddenCount}
            updatedAt={dataset.updatedAt}
          />
        )}

        {/* Filter & Clean Shield Controls (inline at top; collapses automatically on scroll) */}
        <div ref={inlineFilterRef}>
          <FilterPanel
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            filterSettings={filterSettings}
            isCleanShieldActive={isCleanShieldActive}
            cleanFilterEnabled={cleanFilterEnabled}
            onToggleCleanShield={handleToggleCleanShield}
            onUpdateFilters={handleUpdateFilters}
            onResetFilters={handleResetFilters}
            keywordBlacklist={keywordBlacklist}
            onAddKeyword={handleAddKeyword}
            onRemoveKeyword={handleRemoveKeyword}
            onResetKeywords={handleResetKeywords}
            favoriteCount={favoriteGameIds.length}
          />
        </div>

        {/* Loading skeleton on initial fetch */}
        {isLoadingInitial ? (
          <div className={gridContainerClass}>
            {Array.from({ length: isMobile ? 12 : safeDesktopColumns * 3 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white dark:border-[#2A313C] dark:bg-[#161B22]"
              >
                <div className="aspect-video w-full animate-pulse bg-[#E5E7EB] dark:bg-[#21262D]" />
                <div className="space-y-2 p-2.5">
                  <div className="h-3 w-4/5 animate-pulse rounded bg-[#E5E7EB] dark:bg-[#21262D]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[#F3F4F6] dark:bg-[#1F2630]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Clean Deals Section */}
            <section aria-label="알짜 할인 게임 목록" className="space-y-3">
              {hasGeneralFilterActive && (
                <div className="flex items-center justify-between text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
                  <span>
                    현재 검색·세부 조건과 일치하는 알짜 게임:{' '}
                    <strong className="font-semibold text-[#111827] dark:text-white">
                      {visibleCleanGames.length}개
                    </strong>
                  </span>
                </div>
              )}

              {visibleCleanGames.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5DB] bg-white px-6 py-14 text-center dark:border-[#374151] dark:bg-[#161B22]">
                  <p className="text-sm font-semibold text-[#111827] dark:text-white">
                    조건에 맞는 알짜 할인 게임이 없습니다.
                  </p>
                  <p className="mt-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    정가 하한선을 낮추거나 검색어·할인율 조건을 완화해보세요.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#111827] px-4 py-2 text-xs font-medium text-white hover:bg-[#374151] dark:bg-[#F3F4F6] dark:text-[#111827] dark:hover:bg-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>필터 초기화</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className={gridContainerClass}>
                    {visibleCleanGames
                      .slice(0, visibleCleanLimit)
                      .map((item) => (
                        <GameCard
                          key={item.game.id}
                          item={item}
                          isFavorite={favoriteGameIds.includes(item.game.id)}
                          showAsHidden={false}
                          isPendingBlocked={sessionBlockedSet.has(item.game.id)}
                          isAdminUnlocked={adminToolsVisible}
                          viewMode={viewMode}
                          isMobile={isMobile}
                          desktopColumns={safeDesktopColumns}
                          onToggleFavorite={handleToggleFavorite}
                          onUnblockPublisher={handleUnblockPublisher}
                          onHideGame={handleHideGame}
                          onUnhideGame={handleUnhideGame}
                          onRemoveKeyword={handleRemoveKeyword}
                          onLowerMinPrice={handleLowerMinPrice}
                        />
                      ))}
                  </div>
                  <InfiniteScrollSentinel
                    loadedCount={Math.min(visibleCleanLimit, visibleCleanGames.length)}
                    totalCount={visibleCleanGames.length}
                    batchSize={PAGE_SIZE}
                    onLoadMore={handleLoadMoreClean}
                  />
                </>
              )}
            </section>

            {/* Filtered / Hidden Games Preview Section */}
            {showHiddenGames && (
              <section
                aria-label="필터로 숨겨진 게임 목록"
                className="space-y-3 border-t border-dashed border-[#D1D5DB] pt-6 dark:border-[#374151]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#92400E] tabular-nums dark:text-[#FBBF24]">
                      필터로 숨겨진 게임 ({visibleHiddenGames.length}개)
                    </h2>
                    <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      {adminToolsVisible
                        ? '관리자 모드 활성화됨: 카드 상단 사유 뱃지 또는 [차단 해제] 버튼으로 즉시 복구할 수 있습니다.'
                        : '개별 차단한 게임은 이 브라우저(localStorage)에 저장되며, 관리자 모드에서 해제하거나 JSON으로 백업·복원할 수 있습니다.'}
                    </p>
                  </div>
                </div>

                {visibleHiddenGames.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#D1D5DB] py-8 text-center text-xs text-[#6B7280] dark:border-[#374151] dark:text-[#9CA3AF]">
                    현재 검색·세부 조건과 일치하는 숨김 게임이 없습니다.
                  </p>
                ) : (
                  <>
                    <div className={gridContainerClass}>
                      {visibleHiddenGames
                        .slice(0, visibleHiddenLimit)
                        .map((item) => (
                          <GameCard
                            key={item.game.id}
                            item={item}
                            isFavorite={favoriteGameIds.includes(item.game.id)}
                            showAsHidden={true}
                            isPendingBlocked={sessionBlockedSet.has(item.game.id)}
                            isAdminUnlocked={adminToolsVisible}
                            viewMode={viewMode}
                            isMobile={isMobile}
                            desktopColumns={safeDesktopColumns}
                            onToggleFavorite={handleToggleFavorite}
                            onUnblockPublisher={handleUnblockPublisher}
                            onHideGame={handleHideGame}
                            onUnhideGame={handleUnhideGame}
                            onRemoveKeyword={handleRemoveKeyword}
                            onLowerMinPrice={handleLowerMinPrice}
                          />
                        ))}
                    </div>
                    <InfiniteScrollSentinel
                      loadedCount={Math.min(visibleHiddenLimit, visibleHiddenGames.length)}
                      totalCount={visibleHiddenGames.length}
                      batchSize={PAGE_SIZE}
                      onLoadMore={handleLoadMoreHidden}
                    />
                  </>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* Quiet Footer with Non-Official Disclaimer & Legal Links */}
      <footer className="mt-12 border-t border-[#E5E7EB] bg-white/60 py-6 dark:border-[#2A313C] dark:bg-[#161B22]/60">
        <div className="mx-auto max-w-[1680px] space-y-3 px-4 text-xs text-[#6B7280] sm:px-6 dark:text-[#9CA3AF]">
          <p className="leading-relaxed">
            스위치 알짜딜은 한국닌텐도㈜ 및 Nintendo와 제휴·승인 관계가 없는 비공식 할인 정보 큐레이션 사이트입니다. 모든 상표·게임 타이틀·이미지의 저작권은 각 권리사에 있으며, 표시 가격은 하루 1회 수집 기준 참고 정보입니다.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="사이트 정책 및 안내" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <a
                href="/about.html"
                className="font-medium text-[#374151] underline-offset-4 hover:text-[#E60012] hover:underline dark:text-[#D1D5DB] dark:hover:text-[#F87171]"
              >
                사이트 소개
              </a>
              <a
                href="/privacy.html"
                className="font-semibold text-[#111827] underline-offset-4 hover:text-[#E60012] hover:underline dark:text-white dark:hover:text-[#F87171]"
              >
                개인정보처리방침
              </a>
              <a
                href="/terms.html"
                className="font-medium text-[#374151] underline-offset-4 hover:text-[#E60012] hover:underline dark:text-[#D1D5DB] dark:hover:text-[#F87171]"
              >
                이용약관 · 저작권 안내
              </a>
              <a
                href="/contact.html"
                className="font-medium text-[#374151] underline-offset-4 hover:text-[#E60012] hover:underline dark:text-[#D1D5DB] dark:hover:text-[#F87171]"
              >
                문의 · 권리 요청
              </a>
            </nav>
            {adminToolsVisible && (
              <button
                type="button"
                onClick={() => setIsBlockModalOpen(true)}
                className="cursor-pointer font-medium text-[#374151] underline-offset-4 hover:underline dark:text-[#D1D5DB]"
              >
                차단 관리 및 백업
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Floating Filter Backdrop & Slide-Down Panel (when scrolled past inline filter) */}
      {isScrolledPastFilter && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setIsFloatingFilterOpen(false)}
            className={`fixed inset-0 top-14 z-30 bg-black/25 backdrop-blur-[1px] transition-opacity duration-200 ${
              isFloatingFilterOpen
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none'
            }`}
          />

          <div
            className={`fixed inset-x-0 top-14 z-40 px-3 pt-2 sm:px-6 sm:pt-3 transition-all duration-200 ease-out ${
              isFloatingFilterOpen
                ? 'translate-y-0 opacity-100 scale-100 pointer-events-auto'
                : '-translate-y-4 opacity-0 scale-[0.98] pointer-events-none'
            }`}
          >
            <div className="mx-auto max-h-[calc(100vh-5.5rem)] max-w-[1680px] overflow-y-auto rounded-xl">
              <FilterPanel
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                filterSettings={filterSettings}
                isCleanShieldActive={isCleanShieldActive}
                cleanFilterEnabled={cleanFilterEnabled}
                onToggleCleanShield={handleToggleCleanShield}
                onUpdateFilters={handleUpdateFilters}
                onResetFilters={handleResetFilters}
                keywordBlacklist={keywordBlacklist}
                onAddKeyword={handleAddKeyword}
                onRemoveKeyword={handleRemoveKeyword}
                onResetKeywords={handleResetKeywords}
                favoriteCount={favoriteGameIds.length}
                isFloating={true}
                onCloseFloating={() => setIsFloatingFilterOpen(false)}
              />
            </div>
          </div>

          {/* Floating Open / Close Toggle Button */}
          <button
            type="button"
            onClick={() => setIsFloatingFilterOpen((prev) => !prev)}
            aria-expanded={isFloatingFilterOpen}
            aria-label={isFloatingFilterOpen ? '필터 및 검색 접기' : '필터 및 검색 열기'}
            className={`fixed right-4 bottom-5 z-40 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-semibold shadow-lg transition-all duration-200 hover:-translate-y-0.5 sm:right-6 ${
              isFloatingFilterOpen
                ? 'border-[#374151] bg-[#111827] text-white dark:border-[#D1D5DB] dark:bg-[#F3F4F6] dark:text-[#111827]'
                : 'border-[#E60012] bg-[#E60012] text-white hover:bg-[#CC0010]'
            }`}
          >
            {isFloatingFilterOpen ? (
              <>
                <X className="h-4 w-4 shrink-0" />
                <span>필터 접기</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="h-4 w-4 shrink-0" />
                <span>필터 · 검색</span>
                {hasGeneralFilterActive && (
                  <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">
                    적용중
                  </span>
                )}
              </>
            )}
          </button>
        </>
      )}

      {/* Blocklist Manager Modal (Admin-only) */}
      <BlockManagerModal
        isOpen={isBlockModalOpen && adminToolsVisible}
        onClose={() => setIsBlockModalOpen(false)}
        allGames={dataset.games}
        blockedPublishers={blockedPublishers}
        keywordBlacklist={keywordBlacklist}
        hiddenGameIds={hiddenGameIds}
        blockedGameEntries={blockedGameEntries}
        blockedGamesRawText={blockedGamesRawText}
        favoriteGameIds={favoriteGameIds}
        filterSettings={filterSettings}
        onAddPublisher={handleBlockPublisher}
        onUnblockPublisher={handleUnblockPublisher}
        onAddKeyword={handleAddKeyword}
        onRemoveKeyword={handleRemoveKeyword}
        onResetKeywords={handleResetKeywords}
        onUnhideGame={handleUnhideGame}
        onClearHiddenGames={handleClearHiddenGames}
        onImportSettings={handleImportSettings}
        onResetAllCleanRules={handleResetAllCleanRules}
        onNotify={showToast}
      />

      {/* Data Extraction Guide Modal */}
      <DataExtractModal
        isOpen={isExtractModalOpen}
        onClose={() => setIsExtractModalOpen(false)}
        onTriggerJsonUpload={() => salesFileInputRef.current?.click()}
        onNotify={showToast}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 z-50 flex max-w-sm items-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#111827] px-3.5 py-2.5 text-xs font-medium text-white shadow-lg transition-all dark:border-[#374151] dark:bg-[#F3F4F6] dark:text-[#111827] ${
            isScrolledPastFilter ? 'bottom-20 sm:right-6' : 'bottom-4'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#F87171] dark:text-[#DC2626]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399] dark:text-[#059669]" />
          )}
          <span className="leading-snug">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                setToast(null);
              }}
              className="ml-1 shrink-0 cursor-pointer rounded bg-white/15 px-2 py-0.5 font-semibold text-white hover:bg-white/25 dark:bg-black/10 dark:text-[#111827] dark:hover:bg-black/20"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="알림 닫기"
            className="ml-0.5 shrink-0 cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
