import { KR_MONITORED_CATALOG, SHOVELWARE_TEST_GAMES } from '../data/krCatalog.ts';
import type { SaleGame, SalesDataset } from '../types/game.ts';

export const UPDATE_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3시간

interface NintendoPriceItem {
  title_id: number;
  sales_status?: string;
  regular_price?: {
    raw_value?: string;
  };
  discount_price?: {
    raw_value?: string;
    start_datetime?: string;
    end_datetime?: string;
  };
}

interface NintendoPriceResponse {
  prices?: NintendoPriceItem[];
}

export interface LiveSalesResult {
  dataset: SalesDataset;
  fetchedAt: number;
  nextAllowedAt: number;
  liveSaleCount: number;
  monitoredCount: number;
  fromCache: boolean;
}

let cachedDataset: SalesDataset | null = null;
let lastFetchedAt = 0;
let lastManualRefreshAt = 0;

function formatKstDateTime(timestampMs: number): string {
  const kst = new Date(timestampMs + 9 * 60 * 60 * 1000);
  const yyyy = kst.getUTCFullYear();
  const mm = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(kst.getUTCDate()).padStart(2, '0');
  const hh = String(kst.getUTCHours()).padStart(2, '0');
  const min = String(kst.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function isoToKstDate(iso?: string): string {
  if (!iso) return '2099-12-31';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '2099-12-31';
  const kst = new Date(parsed + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

async function fetchFromNintendoKrApi(): Promise<SalesDataset> {
  const ids = KR_MONITORED_CATALOG.map((item) => item.nsuid).filter((id) =>
    /^\d{14}$/.test(id),
  );

  // Batch up to 50 IDs per Nintendo Price API call
  const priceMap = new Map<string, NintendoPriceItem>();
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const url = `https://api.ec.nintendo.com/v1/price?country=KR&lang=ko&ids=${chunk.join(',')}`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SwitchCleanSaleDashboard/1.0',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      throw new Error(`Nintendo Price API HTTP ${res.status}`);
    }

    const json = (await res.json()) as NintendoPriceResponse;
    for (const entry of json.prices ?? []) {
      priceMap.set(String(entry.title_id), entry);
    }
  }

  const liveDiscountedGames: SaleGame[] = [];

  for (const item of KR_MONITORED_CATALOG) {
    const priceInfo = priceMap.get(item.nsuid);
    if (!priceInfo || !priceInfo.discount_price || !priceInfo.regular_price) {
      continue;
    }

    const originalPrice = Number(priceInfo.regular_price.raw_value);
    const salePrice = Number(priceInfo.discount_price.raw_value);

    if (
      !Number.isFinite(originalPrice) ||
      !Number.isFinite(salePrice) ||
      originalPrice <= 0 ||
      salePrice >= originalPrice
    ) {
      continue;
    }

    const discountRate = Math.round(
      ((originalPrice - salePrice) / originalPrice) * 100,
    );

    liveDiscountedGames.push({
      id: item.id,
      title: item.title,
      publisher: item.publisher,
      originalPrice,
      salePrice,
      discountRate,
      saleEndDate: isoToKstDate(priceInfo.discount_price.end_datetime),
      genres: item.genres,
      koreanSupport: item.koreanSupport,
      thumbnail: item.thumbnail,
      storeUrl: item.storeUrl,
    });
  }

  const now = Date.now();
  return {
    updatedAt: formatKstDateTime(now),
    games: [...liveDiscountedGames, ...SHOVELWARE_TEST_GAMES],
  };
}

export async function getLiveSales(forceRefresh = false): Promise<LiveSalesResult> {
  const now = Date.now();

  if (forceRefresh) {
    if (lastManualRefreshAt > 0 && now - lastManualRefreshAt < UPDATE_COOLDOWN_MS) {
      const nextAllowedAt = lastManualRefreshAt + UPDATE_COOLDOWN_MS;
      const err = new Error('COOLDOWN_ACTIVE') as Error & {
        nextAllowedAt?: number;
      };
      err.nextAllowedAt = nextAllowedAt;
      throw err;
    }

    const freshDataset = await fetchFromNintendoKrApi();
    cachedDataset = freshDataset;
    lastFetchedAt = now;
    lastManualRefreshAt = now;

    return {
      dataset: freshDataset,
      fetchedAt: now,
      nextAllowedAt: now + UPDATE_COOLDOWN_MS,
      liveSaleCount: freshDataset.games.length - SHOVELWARE_TEST_GAMES.length,
      monitoredCount: KR_MONITORED_CATALOG.length,
      fromCache: false,
    };
  }

  // GET /api/sales/live: reuse cache for up to 3 hours
  if (cachedDataset && now - lastFetchedAt < UPDATE_COOLDOWN_MS) {
    return {
      dataset: cachedDataset,
      fetchedAt: lastFetchedAt,
      nextAllowedAt: lastManualRefreshAt > 0 ? lastManualRefreshAt + UPDATE_COOLDOWN_MS : 0,
      liveSaleCount: cachedDataset.games.length - SHOVELWARE_TEST_GAMES.length,
      monitoredCount: KR_MONITORED_CATALOG.length,
      fromCache: true,
    };
  }

  const freshDataset = await fetchFromNintendoKrApi();
  cachedDataset = freshDataset;
  lastFetchedAt = now;

  return {
    dataset: freshDataset,
    fetchedAt: now,
    nextAllowedAt: lastManualRefreshAt > 0 ? lastManualRefreshAt + UPDATE_COOLDOWN_MS : 0,
    liveSaleCount: freshDataset.games.length - SHOVELWARE_TEST_GAMES.length,
    monitoredCount: KR_MONITORED_CATALOG.length,
    fromCache: false,
  };
}
