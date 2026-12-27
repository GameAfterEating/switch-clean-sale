import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getLiveSales } from './src/server/liveSales.ts';
import {
  MAX_SHARED_BODY_BYTES,
  deleteSharedSales,
  isSameOriginOrCustomHeader,
  readSharedSales,
  writeSharedSales,
} from './src/server/sharedSales.ts';
import {
  MAX_BLOCKED_BODY_BYTES,
  addBlockedGame,
  clearBlockedGames,
  readBlockedGames,
  removeBlockedGame,
} from './src/server/blockedGames.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use('/api/blocked-games', express.json({ limit: MAX_BLOCKED_BODY_BYTES }));
  app.use(express.json({ limit: MAX_SHARED_BODY_BYTES }));

  app.get('/api/blocked-games', (_req, res) => {
    res.json(readBlockedGames());
  });

  app.post('/api/blocked-games', (req, res) => {
    const allowed = isSameOriginOrCustomHeader(
      req.headers.origin,
      req.headers.host,
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : undefined,
      typeof req.headers['x-requested-with'] === 'string'
        ? req.headers['x-requested-with']
        : undefined,
    );
    if (!allowed) {
      res.status(403).json({ error: '허용되지 않은 요청 출처입니다.' });
      return;
    }

    try {
      const body =
        req.body && typeof req.body === 'object'
          ? (req.body as Record<string, unknown>)
          : {};
      const snapshot = addBlockedGame(body.id, body.title);
      res.json(snapshot);
    } catch (error) {
      const err = error as Error;
      if (err.message === 'INVALID_ID') {
        res.status(400).json({ error: '올바른 게임 ID가 아닙니다.' });
        return;
      }
      if (err.message === 'LIMIT_REACHED') {
        res.status(429).json({ error: '차단 목록 최대 한도에 도달했습니다.' });
        return;
      }
      res.status(500).json({ error: '차단 게임을 저장하지 못했습니다.' });
    }
  });

  app.delete('/api/blocked-games', (req, res) => {
    const allowed = isSameOriginOrCustomHeader(
      req.headers.origin,
      req.headers.host,
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : undefined,
      typeof req.headers['x-requested-with'] === 'string'
        ? req.headers['x-requested-with']
        : undefined,
    );
    if (!allowed || req.headers['x-admin-unlock'] !== '1') {
      res.status(403).json({ error: '관리자 모드에서만 차단을 해제할 수 있습니다.' });
      return;
    }

    try {
      if (req.query.all === '1') {
        res.json(clearBlockedGames());
        return;
      }
      const id =
        typeof req.query.id === 'string'
          ? req.query.id
          : (req.body as Record<string, unknown> | undefined)?.id;
      res.json(removeBlockedGame(id));
    } catch (error) {
      const err = error as Error;
      if (err.message === 'INVALID_ID') {
        res.status(400).json({ error: '올바른 게임 ID가 아닙니다.' });
        return;
      }
      res.status(500).json({ error: '차단 해제 중 오류가 발생했습니다.' });
    }
  });

  app.get('/api/sales/shared', (_req, res) => {
    const shared = readSharedSales();
    if (!shared) {
      res.status(404).json({ error: '저장된 공유 sales.json 파일이 없습니다.' });
      return;
    }
    res.json(shared);
  });

  app.post('/api/sales/shared', (req, res) => {
    const allowed = isSameOriginOrCustomHeader(
      req.headers.origin,
      req.headers.host,
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : undefined,
      typeof req.headers['x-requested-with'] === 'string'
        ? req.headers['x-requested-with']
        : undefined,
    );
    if (!allowed) {
      res.status(403).json({ error: '허용되지 않은 요청 출처입니다.' });
      return;
    }

    try {
      const saved = writeSharedSales(req.body);
      res.json({
        fileName: saved.fileName,
        uploadedAt: saved.uploadedAt,
        updatedAt: saved.dataset.updatedAt,
        count: saved.count,
      });
    } catch (error) {
      const err = error as Error;
      if (err.message === 'INVALID_DATASET') {
        res.status(400).json({ error: '올바른 sales.json 형식이 아닙니다.' });
        return;
      }
      res.status(500).json({ error: '서버에 파일을 저장하지 못했습니다.' });
    }
  });

  app.delete('/api/sales/shared', (req, res) => {
    const allowed = isSameOriginOrCustomHeader(
      req.headers.origin,
      req.headers.host,
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : undefined,
      typeof req.headers['x-requested-with'] === 'string'
        ? req.headers['x-requested-with']
        : undefined,
    );
    if (!allowed) {
      res.status(403).json({ error: '허용되지 않은 요청 출처입니다.' });
      return;
    }

    try {
      const deleted = deleteSharedSales();
      res.json({ deleted });
    } catch {
      res.status(500).json({ error: '서버 파일 삭제 중 오류가 발생했습니다.' });
    }
  });

  app.get('/api/sales/live', async (_req, res) => {
    try {
      const result = await getLiveSales(false);
      res.json(result);
    } catch {
      res.status(502).json({
        error: '한국 닌텐도 e숍 가격 정보를 불러오지 못했습니다.',
      });
    }
  });

  app.post('/api/sales/refresh', async (_req, res) => {
    try {
      const result = await getLiveSales(true);
      res.json(result);
    } catch (error) {
      const err = error as Error & { nextAllowedAt?: number };
      if (err.message === 'COOLDOWN_ACTIVE') {
        res.status(429).json({
          error: '3시간 이내에는 다시 업데이트할 수 없습니다.',
          nextAllowedAt: err.nextAllowedAt ?? 0,
        });
        return;
      }
      res.status(502).json({
        error: '실시간 가격 업데이트 중 오류가 발생했습니다.',
      });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProduction =
    process.env.NODE_ENV === 'production' || fs.existsSync(distDir);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
