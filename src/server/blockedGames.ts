import fs from 'node:fs';
import path from 'node:path';

export const MAX_BLOCKED_BODY_BYTES = 16 * 1024; // 16 KB
const MAX_BLOCKED_ENTRIES = 20000;
const ID_PATTERN = /^[A-Za-z0-9._-]{1,120}$/;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BLOCKED_TEXT_FILE = path.resolve(DATA_DIR, 'blocked-games.txt');

export interface BlockedGameEntry {
  id: string;
  title: string;
}

export interface BlockedGamesSnapshot {
  ids: string[];
  entries: BlockedGameEntry[];
  rawText: string;
}

function ensureSafePath(filePath: string): string {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('INVALID_PATH');
  }
  return resolved;
}

export function sanitizeBlockedId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim();
  return ID_PATTERN.test(cleaned) ? cleaned : '';
}

export function sanitizeBlockedTitle(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

export function serializeBlockedEntries(entries: BlockedGameEntry[]): string {
  if (entries.length === 0) return '';
  return entries
    .map((entry) => (entry.title ? `${entry.id}\t${entry.title}` : entry.id))
    .join('\n') + '\n';
}

export function parseBlockedText(rawText: string): BlockedGameEntry[] {
  const map = new Map<string, BlockedGameEntry>();
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const tabIdx = line.indexOf('\t');
    const rawId = tabIdx === -1 ? line : line.slice(0, tabIdx);
    const rawTitle = tabIdx === -1 ? '' : line.slice(tabIdx + 1);
    const id = sanitizeBlockedId(rawId);
    if (!id) continue;
    const title = sanitizeBlockedTitle(rawTitle);
    if (!map.has(id)) {
      map.set(id, { id, title });
    }
    if (map.size >= MAX_BLOCKED_ENTRIES) break;
  }

  return Array.from(map.values());
}

function writeEntriesAtomic(entries: BlockedGameEntry[]): BlockedGamesSnapshot {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const targetPath = ensureSafePath(BLOCKED_TEXT_FILE);
  const tempPath = ensureSafePath(
    path.resolve(DATA_DIR, `blocked-games.${process.pid}.${Date.now()}.tmp`),
  );
  const rawText = serializeBlockedEntries(entries);
  fs.writeFileSync(tempPath, rawText, 'utf-8');
  fs.renameSync(tempPath, targetPath);

  return {
    ids: entries.map((e) => e.id),
    entries,
    rawText,
  };
}

export function readBlockedGames(): BlockedGamesSnapshot {
  try {
    const safePath = ensureSafePath(BLOCKED_TEXT_FILE);
    if (!fs.existsSync(safePath)) {
      return { ids: [], entries: [], rawText: '' };
    }
    const rawText = fs.readFileSync(safePath, 'utf-8');
    const entries = parseBlockedText(rawText);
    return {
      ids: entries.map((e) => e.id),
      entries,
      rawText: serializeBlockedEntries(entries),
    };
  } catch {
    return { ids: [], entries: [], rawText: '' };
  }
}

export function addBlockedGame(rawId: unknown, rawTitle: unknown): BlockedGamesSnapshot {
  const id = sanitizeBlockedId(rawId);
  if (!id) {
    throw new Error('INVALID_ID');
  }
  const title = sanitizeBlockedTitle(rawTitle);
  const current = readBlockedGames().entries;

  const existingIdx = current.findIndex((e) => e.id === id);
  if (existingIdx !== -1) {
    if (title && !current[existingIdx].title) {
      current[existingIdx] = { id, title };
      return writeEntriesAtomic(current);
    }
    return {
      ids: current.map((e) => e.id),
      entries: current,
      rawText: serializeBlockedEntries(current),
    };
  }

  if (current.length >= MAX_BLOCKED_ENTRIES) {
    throw new Error('LIMIT_REACHED');
  }

  const next = [...current, { id, title }];
  return writeEntriesAtomic(next);
}

export function removeBlockedGame(rawId: unknown): BlockedGamesSnapshot {
  const id = sanitizeBlockedId(rawId);
  if (!id) {
    throw new Error('INVALID_ID');
  }
  const current = readBlockedGames().entries;
  const next = current.filter((e) => e.id !== id);
  return writeEntriesAtomic(next);
}

export function clearBlockedGames(): BlockedGamesSnapshot {
  return writeEntriesAtomic([]);
}
