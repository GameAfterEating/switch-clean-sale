import fs from 'fs';
import path from 'path';
import type { SaleGame, SalesDataset } from '../types/game.ts';

export const MAX_SHARED_BODY_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_GAMES = 20000;
const MAX_STRING_LEN = 500;
const MAX_URL_LEN = 1000;
const MAX_GENRES = 12;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SHARED_FILE_PATH = path.resolve(DATA_DIR, 'shared-sales.json');

export interface SharedSalesEnvelope {
  dataset: SalesDataset;
  fileName: string;
  uploadedAt: number;
  count: number;
}

function ensureSafePath(filePath: string): string {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('INVALID_PATH');
  }
  return resolved;
}

function sanitizeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, MAX_URL_LEN);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizeString(raw: unknown, maxLen = MAX_STRING_LEN): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function sanitizeFileName(raw: unknown): string {
  if (typeof raw !== 'string') return 'sales.json';
  const base = path.basename(raw).replace(/[^\w.\-\u3131-\uD7A3 ]/g, '').trim();
  if (!base) return 'sales.json';
  return base.slice(0, 80);
}

function sanitizeFiniteNumber(raw: unknown, fallback = 0): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100_000_000) {
    return fallback;
  }
  return Math.round(num);
}

function sanitizeDataset(input: unknown): SalesDataset | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  if (typeof obj.updatedAt !== 'string' || !Array.isArray(obj.games)) {
    return null;
  }
  if (obj.games.length === 0 || obj.games.length > MAX_GAMES) {
    return null;
  }

  const updatedAt = sanitizeString(obj.updatedAt, 40) || new Date().toISOString().slice(0, 16).replace('T', ' ');
  const games: SaleGame[] = [];

  for (const item of obj.games) {
    if (!item || typeof item !== 'object') return null;
    const g = item as Record<string, unknown>;

    const id = sanitizeString(g.id, 120);
    const title = sanitizeString(g.title, 250);
    if (!id || !title) return null;

    const publisher = sanitizeString(g.publisher, 150) || 'Nintendo eShop';
    const originalPrice = sanitizeFiniteNumber(g.originalPrice, 0);
    const salePrice = sanitizeFiniteNumber(g.salePrice, originalPrice);
    const discountRateRaw = sanitizeFiniteNumber(g.discountRate, 0);
    const discountRate = Math.min(100, Math.max(0, discountRateRaw));
    const saleEndDate = sanitizeString(g.saleEndDate, 20);
    const genres = Array.isArray(g.genres)
      ? g.genres
          .filter((x): x is string => typeof x === 'string')
          .map((x) => x.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, MAX_GENRES)
      : [];
    const koreanSupport = typeof g.koreanSupport === 'boolean' ? g.koreanSupport : true;
    const thumbnail = sanitizeUrl(g.thumbnail);
    const storeUrl = sanitizeUrl(g.storeUrl);

    games.push({
      id,
      title,
      publisher,
      originalPrice,
      salePrice,
      discountRate,
      saleEndDate,
      genres,
      koreanSupport,
      thumbnail,
      storeUrl,
    });
  }

  return { updatedAt, games };
}

export function isSameOriginOrCustomHeader(
  originHeader: string | undefined,
  hostHeader: string | undefined,
  forwardedHostHeader: string | undefined,
  customHeader: string | undefined,
): boolean {
  if (originHeader) {
    const expectedHost = (forwardedHostHeader || hostHeader || '').split(',')[0].trim();
    if (!expectedHost) {
      return false;
    }
    try {
      const parsedOrigin = new URL(originHeader);
      return parsedOrigin.host === expectedHost;
    } catch {
      return false;
    }
  }
  return customHeader === 'SwitchCleanSale';
}

export function readSharedSales(): SharedSalesEnvelope | null {
  try {
    const safePath = ensureSafePath(SHARED_FILE_PATH);
    if (!fs.existsSync(safePath)) return null;
    const raw = fs.readFileSync(safePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<SharedSalesEnvelope>;
    const dataset = sanitizeDataset(parsed.dataset);
    if (!dataset) return null;
    return {
      dataset,
      fileName: sanitizeFileName(parsed.fileName),
      uploadedAt: typeof parsed.uploadedAt === 'number' ? parsed.uploadedAt : Date.now(),
      count: dataset.games.length,
    };
  } catch {
    return null;
  }
}

export function writeSharedSales(payload: unknown): SharedSalesEnvelope {
  if (!payload || typeof payload !== 'object') {
    throw new Error('INVALID_DATASET');
  }
  const obj = payload as Record<string, unknown>;
  const rawDataset = obj.dataset ?? payload;
  const dataset = sanitizeDataset(rawDataset);
  if (!dataset) {
    throw new Error('INVALID_DATASET');
  }

  const envelope: SharedSalesEnvelope = {
    dataset,
    fileName: sanitizeFileName(obj.fileName),
    uploadedAt: Date.now(),
    count: dataset.games.length,
  };

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const targetPath = ensureSafePath(SHARED_FILE_PATH);
  const tempPath = ensureSafePath(path.resolve(DATA_DIR, `shared-sales.${process.pid}.${Date.now()}.tmp`));

  fs.writeFileSync(tempPath, JSON.stringify(envelope), 'utf-8');
  fs.renameSync(tempPath, targetPath);

  return envelope;
}

export function deleteSharedSales(): boolean {
  const safePath = ensureSafePath(SHARED_FILE_PATH);
  if (!fs.existsSync(safePath)) {
    return false;
  }
  fs.unlinkSync(safePath);
  return true;
}
