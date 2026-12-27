import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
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

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'kr-eshop-live-price-api',
        configureServer(server) {
          server.middlewares.use('/api/blocked-games', (req, res, next) => {
            const setJson = () => res.setHeader('Content-Type', 'application/json');

            if (req.method === 'GET') {
              setJson();
              res.end(JSON.stringify(readBlockedGames()));
              return;
            }

            if (req.method === 'POST' || req.method === 'DELETE') {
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
                setJson();
                res.statusCode = 403;
                res.end(JSON.stringify({ error: '허용되지 않은 요청 출처입니다.' }));
                return;
              }
            }

            if (req.method === 'DELETE') {
              setJson();
              if (req.headers['x-admin-unlock'] !== '1') {
                res.statusCode = 403;
                res.end(
                  JSON.stringify({ error: '관리자 모드에서만 차단을 해제할 수 있습니다.' }),
                );
                return;
              }
              try {
                const parsedUrl = new URL(req.url || '/', 'http://localhost');
                if (parsedUrl.searchParams.get('all') === '1') {
                  res.end(JSON.stringify(clearBlockedGames()));
                  return;
                }
                const id = parsedUrl.searchParams.get('id') || '';
                res.end(JSON.stringify(removeBlockedGame(id)));
              } catch (error) {
                const err = error as Error;
                res.statusCode = err.message === 'INVALID_ID' ? 400 : 500;
                res.end(
                  JSON.stringify({
                    error:
                      res.statusCode === 400
                        ? '올바른 게임 ID가 아닙니다.'
                        : '차단 해제 중 오류가 발생했습니다.',
                  }),
                );
              }
              return;
            }

            if (req.method === 'POST') {
              const chunks: Buffer[] = [];
              let totalBytes = 0;
              let aborted = false;

              req.on('data', (chunk: Buffer) => {
                if (aborted) return;
                totalBytes += chunk.length;
                if (totalBytes > MAX_BLOCKED_BODY_BYTES) {
                  aborted = true;
                  setJson();
                  res.statusCode = 413;
                  res.end(JSON.stringify({ error: '요청 크기가 너무 큽니다.' }));
                  req.destroy();
                  return;
                }
                chunks.push(chunk);
              });

              req.on('end', () => {
                if (aborted) return;
                setJson();
                try {
                  const parsed: unknown = JSON.parse(
                    Buffer.concat(chunks).toString('utf-8'),
                  );
                  const body =
                    parsed && typeof parsed === 'object'
                      ? (parsed as Record<string, unknown>)
                      : {};
                  res.end(JSON.stringify(addBlockedGame(body.id, body.title)));
                } catch (error) {
                  const err = error as Error;
                  if (err.message === 'LIMIT_REACHED') {
                    res.statusCode = 429;
                    res.end(
                      JSON.stringify({ error: '차단 목록 최대 한도에 도달했습니다.' }),
                    );
                    return;
                  }
                  res.statusCode =
                    err.message === 'INVALID_ID' || err instanceof SyntaxError ? 400 : 500;
                  res.end(
                    JSON.stringify({
                      error:
                        res.statusCode === 400
                          ? '올바른 게임 ID가 아닙니다.'
                          : '차단 게임을 저장하지 못했습니다.',
                    }),
                  );
                }
              });
              return;
            }

            return next();
          });

          server.middlewares.use('/api/sales/shared', (req, res, next) => {
            const setJson = () => res.setHeader('Content-Type', 'application/json');

            if (req.method === 'GET') {
              const shared = readSharedSales();
              setJson();
              if (!shared) {
                res.statusCode = 404;
                res.end(JSON.stringify({ error: '저장된 공유 sales.json 파일이 없습니다.' }));
                return;
              }
              res.end(JSON.stringify(shared));
              return;
            }

            if (req.method === 'POST' || req.method === 'DELETE') {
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
                setJson();
                res.statusCode = 403;
                res.end(JSON.stringify({ error: '허용되지 않은 요청 출처입니다.' }));
                return;
              }
            }

            if (req.method === 'DELETE') {
              setJson();
              try {
                const deleted = deleteSharedSales();
                res.end(JSON.stringify({ deleted }));
              } catch {
                res.statusCode = 500;
                res.end(JSON.stringify({ error: '서버 파일 삭제 중 오류가 발생했습니다.' }));
              }
              return;
            }

            if (req.method === 'POST') {
              const chunks: Buffer[] = [];
              let totalBytes = 0;
              let aborted = false;

              req.on('data', (chunk: Buffer) => {
                if (aborted) return;
                totalBytes += chunk.length;
                if (totalBytes > MAX_SHARED_BODY_BYTES) {
                  aborted = true;
                  setJson();
                  res.statusCode = 413;
                  res.end(JSON.stringify({ error: '파일 크기가 허용 한도(15MB)를 초과했습니다.' }));
                  req.destroy();
                  return;
                }
                chunks.push(chunk);
              });

              req.on('end', () => {
                if (aborted) return;
                setJson();
                try {
                  const body = JSON.parse(Buffer.concat(chunks).toString('utf-8')) as unknown;
                  const saved = writeSharedSales(body);
                  res.end(
                    JSON.stringify({
                      fileName: saved.fileName,
                      uploadedAt: saved.uploadedAt,
                      updatedAt: saved.dataset.updatedAt,
                      count: saved.count,
                    }),
                  );
                } catch (error) {
                  const err = error as Error;
                  res.statusCode = err.message === 'INVALID_DATASET' || err instanceof SyntaxError ? 400 : 500;
                  res.end(
                    JSON.stringify({
                      error:
                        res.statusCode === 400
                          ? '올바른 sales.json 형식이 아닙니다.'
                          : '서버에 파일을 저장하지 못했습니다.',
                    }),
                  );
                }
              });
              return;
            }

            return next();
          });

          server.middlewares.use('/api/sales/live', async (req, res, next) => {
            if (req.method !== 'GET') return next();
            try {
              const result = await getLiveSales(false);
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result));
            } catch {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: '한국 닌텐도 e숍 가격 정보를 불러오지 못했습니다.',
                }),
              );
            }
          });

          server.middlewares.use('/api/sales/refresh', async (req, res, next) => {
            if (req.method !== 'POST') return next();
            try {
              const result = await getLiveSales(true);
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result));
            } catch (error) {
              const err = error as Error & { nextAllowedAt?: number };
              res.setHeader('Content-Type', 'application/json');
              if (err.message === 'COOLDOWN_ACTIVE') {
                res.statusCode = 429;
                res.end(
                  JSON.stringify({
                    error: '3시간 이내에는 다시 업데이트할 수 없습니다.',
                    nextAllowedAt: err.nextAllowedAt ?? 0,
                  }),
                );
                return;
              }
              res.statusCode = 502;
              res.end(
                JSON.stringify({
                  error: '실시간 가격 업데이트 중 오류가 발생했습니다.',
                }),
              );
            }
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
