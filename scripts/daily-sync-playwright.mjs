#!/usr/bin/env node
/**
 * 한국 닌텐도 e숍 전체 세일 목록 자동 동기화 스크립트 (2단계 구조)
 *
 * 1단계: Playwright(Chromium)로 store.nintendo.co.kr/digital/sale 전체 페이지 수집
 *        (제목, 14자리 NSUID, 공식 썸네일, 배급사, Switch 2 여부, 스토어 URL)
 * 2단계: 수집한 NSUID를 50개씩 묶어 닌텐도 공식 가격 API(api.ec.nintendo.com)로
 *        정가·할인가·할인율·정확한 세일 마감일(KST YYYY-MM-DD) 동기화
 *
 * 사전 준비:
 *   npm install -D playwright
 *   npx playwright install chromium
 *
 * 실행 예시:
 *   node scripts/daily-sync-playwright.mjs
 *   node scripts/daily-sync-playwright.mjs --out public/sales.json
 *   OUTPUT_PATH=/volume1/web/eshop/sales.json node scripts/daily-sync-playwright.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const SALE_BASE_URL = 'https://store.nintendo.co.kr/digital/sale';
const PRICE_API_BASE_URL = 'https://api.ec.nintendo.com/v1/price';

const PAGE_CONCURRENCY = Math.max(1, Number(process.env.PAGE_CONCURRENCY) || 2);
const PAGE_DELAY_MS = Math.max(100, Number(process.env.PAGE_DELAY_MS) || 400);
const DETAIL_CONCURRENCY = Math.max(1, Number(process.env.DETAIL_CONCURRENCY) || 4);
const DETAIL_DELAY_MS = Math.max(80, Number(process.env.DETAIL_DELAY_MS) || 200);
// 기본값 0: 상세 페이지 3,400건 개별 조회를 생략해 서버 부하를 낮추고 동기화를 빠르게 유지
const PUBLISHER_FETCH_LIMIT = Math.max(0, Number(process.env.PUBLISHER_FETCH_LIMIT ?? 0));
const PRICE_BATCH_SIZE = 50;
const PRICE_DELAY_MS = Math.max(100, Number(process.env.PRICE_DELAY_MS) || 250);
const MAX_PAGES_LIMIT = Math.max(1, Number(process.env.MAX_PAGES_LIMIT) || 300);

// 광고 정책 및 건전성 보호를 위해 성인·선정적 키워드 포함 게임은 배포 데이터에서 원천 제외
const PUBLIC_SAFETY_EXCLUDE_KEYWORDS = [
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

function isPubliclySafeTitle(title) {
  if (!title || typeof title !== 'string') return false;
  const lower = title.toLowerCase();
  return !PUBLIC_SAFETY_EXCLUDE_KEYWORDS.some((kw) => lower.includes(kw));
}

function loadCachedDetails(outputPath) {
  const cache = {};
  try {
    if (!fs.existsSync(outputPath)) return cache;
    const raw = JSON.parse(fs.readFileSync(outputPath, 'utf-8'));
    if (Array.isArray(raw?.games)) {
      for (const g of raw.games) {
        if (
          typeof g?.id === 'string' &&
          typeof g?.publisher === 'string' &&
          g.publisher.trim() &&
          g.publisher.trim().toLowerCase() !== 'nintendo eshop'
        ) {
          cache[g.id] = {
            publisher: g.publisher.trim(),
            koreanSupport: typeof g.koreanSupport === 'boolean' ? g.koreanSupport : true,
            genres: Array.isArray(g.genres) ? g.genres : undefined,
          };
        }
      }
    }
  } catch {
    // Ignore invalid existing file
  }
  return cache;
}

function parseOutputPath() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  if (outIdx !== -1 && args[outIdx + 1]) {
    return path.resolve(process.cwd(), args[outIdx + 1]);
  }
  if (process.env.OUTPUT_PATH) {
    return path.resolve(process.cwd(), process.env.OUTPUT_PATH);
  }
  return path.resolve(process.cwd(), 'public', 'sales.json');
}

function formatKstDateTime(timestampMs = Date.now()) {
  const kst = new Date(timestampMs + 9 * 60 * 60 * 1000);
  const yyyy = kst.getUTCFullYear();
  const mm = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(kst.getUTCDate()).padStart(2, '0');
  const hh = String(kst.getUTCHours()).padStart(2, '0');
  const min = String(kst.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function isoToKstDate(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  const kst = new Date(parsed + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHttpUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

/**
 * 1단계: Playwright 브라우저 세션 안에서 store.nintendo.co.kr/digital/sale 전체 페이지 수집
 */
async function scrapeNintendoKrStore(cachedDetails = {}) {
  console.log('[1단계] Chromium 브라우저 시작 및 한국 닌텐도 스토어 접속 중...');
  const browser = await chromium.launch({
    headless: process.env.HEADLESS !== 'false',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
    ],
  });

  try {
    const context = await browser.newContext({
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
      viewport: { width: 1440, height: 900 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    });

    const page = await context.newPage();

    // 불필요한 폰트·미디어 차단으로 초기 로딩 속도 향상
    await page.route('**/*.{woff,woff2,ttf,mp4,webm}', (route) => route.abort());

    await page.goto(`${SALE_BASE_URL}?p=1`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });

    // AWS WAF 챌린지 통과 및 상품 카드 렌더링 대기
    await page.waitForSelector(
      '.category-product-item, .product-item, li.item.product',
      { timeout: 60000 },
    );

    console.log('[1단계] 스토어 접속 성공. 전체 세일 페이지 병렬 수집을 시작합니다...');

    const scraped = await page.evaluate(
      async ({
        baseUrl,
        concurrency,
        delayMs,
        detailConcurrency,
        detailDelayMs,
        maxPagesLimit,
        cachedDetailMap,
        publisherFetchLimit,
      }) => {
        const parsePrice = (txt) =>
          Number(String(txt || '').replace(/[^\d]/g, '')) || 0;

        const cleanText = (node) => {
          if (!node) return '';
          const clone = node.cloneNode(true);
          clone.querySelectorAll('style, script').forEach((n) => n.remove());
          return (clone.textContent || '').replace(/\s+/g, ' ').trim();
        };

        const parseDoc = (doc) => {
          const cards = doc.querySelectorAll(
            '.category-product-item, .product-item, li.item.product',
          );
          const items = [];

          cards.forEach((el) => {
            const titleEl = el.querySelector(
              '.category-product-item-title-link, a.product-item-link, .product-item-name a, .category-product-item-title a, .product-item-name, .category-product-item-title, .product-item-details a[href*="/700"]',
            );
            const linkEl =
              titleEl?.closest('a') ||
              el.querySelector(
                'a.category-product-item-title-link, a.product-item-link, a[href*="/700"]',
              );
            const href = linkEl?.getAttribute('href') || '';
            const imgEl = el.querySelector('img.product-image-photo, img');

            let title =
              cleanText(titleEl) ||
              Array.from(el.querySelectorAll('a[href*="/700"]'))
                .map(cleanText)
                .find(Boolean) ||
              (imgEl?.getAttribute('alt') || '').trim() ||
              (linkEl?.getAttribute('title') || '').trim();
            title = title.replace(/\.[a-z0-9_-]+\s*\{[^}]*\}/gi, '').trim();
            if (!title || !href) return;

            const idMatch = href.match(/(700\d{11})/);
            const id = idMatch
              ? idMatch[1]
              : href.split('/').filter(Boolean).pop() || title;
            const storeUrl = href.startsWith('http')
              ? href
              : `https://store.nintendo.co.kr${href}`;

            const oldAttr = el
              .querySelector('[data-price-type="oldPrice"]')
              ?.getAttribute('data-price-amount');
            const finalAttr = el
              .querySelector('[data-price-type="finalPrice"]')
              ?.getAttribute('data-price-amount');
            const originalPrice =
              Number(oldAttr) ||
              parsePrice(
                el.querySelector('.old-price .price, .price-box .old-price')
                  ?.textContent,
              );
            const salePrice =
              Number(finalAttr) ||
              parsePrice(
                el.querySelector(
                  '.special-price .price, .price-final_price .price, .price',
                )?.textContent,
              );
            const reg = originalPrice > 0 ? originalPrice : salePrice;
            const sale = salePrice > 0 ? salePrice : reg;
            const discountRate =
              reg > 0 && sale < reg
                ? Math.round(((reg - sale) / reg) * 100)
                : 0;

            const thumbnail =
              imgEl?.getAttribute('data-src') ||
              imgEl?.getAttribute('src') ||
              '';
            const publisher =
              cleanText(
                el.querySelector(
                  '.category-product-item-publisher, .product-item-publisher',
                ),
              ) || 'Nintendo eShop';

            const isSwitch2 =
              /switch\s*2|스위치\s*2/i.test(title) ||
              /switch\s*2|스위치\s*2/i.test(cleanText(el)) ||
              Boolean(
                el.querySelector(
                  '[class*="switch2"], [class*="switch-2"], img[alt*="Switch 2" i], img[src*="switch2" i], img[src*="switch_2" i]',
                ),
              );

            items.push({
              id,
              title,
              publisher,
              originalPrice: reg,
              salePrice: sale,
              discountRate,
              saleEndDate: '',
              genres: isSwitch2 ? ['Nintendo Switch 2'] : ['Nintendo Switch'],
              koreanSupport: true,
              thumbnail,
              storeUrl,
            });
          });

          return items;
        };

        const firstItems = parseDoc(document);
        const totalText =
          document.querySelector(
            '.toolbar-amount, .category-product-list-count',
          )?.textContent || document.body.innerText;
        const totalMatch = totalText.match(/\/\s*([\d,]+)\s*건|총\s*([\d,]+)/);
        const totalCount = totalMatch
          ? Number((totalMatch[1] || totalMatch[2]).replace(/,/g, ''))
          : firstItems.length;
        const perPage = Math.max(firstItems.length, 24);
        const totalPages = Math.min(
          maxPagesLimit,
          Math.max(1, Math.ceil(totalCount / perPage)),
        );

        const map = new Map();
        firstItems.forEach((g) => map.set(g.id, g));

        for (let p = 2; p <= totalPages; p += concurrency) {
          const batch = [];
          for (let k = p; k < p + concurrency && k <= totalPages; k++) {
            batch.push(
              fetch(`${baseUrl}?p=${k}`, { credentials: 'include' })
                .then((r) => (r.ok ? r.text() : ''))
                .then((html) =>
                  html
                    ? parseDoc(new DOMParser().parseFromString(html, 'text/html'))
                    : [],
                )
                .catch(() => []),
            );
          }
          const results = await Promise.all(batch);
          results.flat().forEach((g) => map.set(g.id, g));
          await new Promise((r) => setTimeout(r, delayMs));
        }

        const allGames = Array.from(map.values());

        // 기존에 확보된 배급사·지원 언어·장르 캐시 적용
        for (const g of allGames) {
          const cached = cachedDetailMap[g.id];
          if (g.publisher === 'Nintendo eShop' && cached?.publisher) {
            g.publisher = cached.publisher;
            if (typeof cached.koreanSupport === 'boolean') {
              g.koreanSupport = cached.koreanSupport;
            }
            if (Array.isArray(cached.genres) && cached.genres.length > 0) {
              const isSw2 = g.genres.includes('Nintendo Switch 2');
              const mergedGenres = [...cached.genres];
              if (isSw2 && !mergedGenres.includes('Nintendo Switch 2')) {
                mergedGenres.unshift('Nintendo Switch 2');
              }
              g.genres = mergedGenres;
            }
          }
        }

        // 배급사가 아직 공통 표기('Nintendo eShop')인 항목은 상품 상세 페이지에서
        // 한국 닌텐도 스토어(Magento 2)의 .publisher .product-attribute-val 등 실제 속성 추출
        const extractDetailFromPage = (doc) => {
          let publisher = '';
          let koreanSupport = null;

          // 1) 한국 닌텐도 스토어 공식 Magento 2 속성 셀렉터 우선 조회
          const directPubNode = doc.querySelector(
            '.publisher .product-attribute-val, .product-attribute.publisher .product-attribute-val, [class*="publisher"] .product-attribute-val, .product-attribute-publisher .product-attribute-val',
          );
          const directPub = cleanText(directPubNode);
          if (directPub && directPub.length <= 80) {
            publisher = directPub;
          }

          // 2) 일반 속성 행(메이커 / 발매원 / 배급사 / 판매원) 탐색
          if (!publisher) {
            const rows = doc.querySelectorAll(
              '.product-attribute, tr, .product-attribute-list-item, .product-attribute-item, dl',
            );
            for (const row of rows) {
              const labelNode = row.querySelector(
                '.product-attribute-title, .product-attribute-label, th, dt, .attribute-label, .label, h3, strong',
              );
              const valNode = row.querySelector(
                '.product-attribute-val, .product-attribute-value, td, dd, .attribute-value, .value',
              );
              const label = cleanText(labelNode);
              if (
                /메이커|배급사|발매원|판매원|제작사|퍼블리셔|소프트웨어\s*회사|publisher|manufacturer/i.test(
                  label,
                )
              ) {
                const val = cleanText(valNode);
                if (val && val.length <= 80) {
                  publisher = val;
                  break;
                }
              }
            }
          }

          // 3) JSON-LD fallback
          if (!publisher) {
            const ldScripts = doc.querySelectorAll('script[type="application/ld+json"]');
            for (const sc of ldScripts) {
              try {
                const data = JSON.parse(sc.textContent || '');
                const brand =
                  (typeof data?.brand === 'string' ? data.brand : data?.brand?.name) ||
                  (typeof data?.publisher === 'string' ? data.publisher : data?.publisher?.name);
                if (typeof brand === 'string' && brand.trim() && brand.trim().length <= 80) {
                  publisher = brand.trim();
                  break;
                }
              } catch {
                // Ignore malformed JSON-LD
              }
            }
          }

          // 4) 대응 언어에서 한국어 지원 여부 확인
          const langNode = doc.querySelector(
            '.supported_languages .product-attribute-val, .product-attribute.supported_languages .product-attribute-val, [class*="language"] .product-attribute-val',
          );
          const langText = cleanText(langNode);
          if (langText) {
            koreanSupport = /한국어|korean/i.test(langText);
          }

          return { publisher, koreanSupport };
        };

        const missingPublisherGames = allGames
          .filter((g) => g.publisher === 'Nintendo eShop' && g.storeUrl)
          .slice(0, publisherFetchLimit);

        let enrichedPublisherCount = 0;
        const samplePublishers = [];
        for (let i = 0; i < missingPublisherGames.length; i += detailConcurrency) {
          const chunk = missingPublisherGames.slice(i, i + detailConcurrency);
          await Promise.all(
            chunk.map(async (g) => {
              try {
                const res = await fetch(g.storeUrl, { credentials: 'include' });
                if (!res.ok) return;
                const html = await res.text();
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const detail = extractDetailFromPage(doc);
                if (
                  detail.publisher &&
                  detail.publisher.toLowerCase() !== 'nintendo eshop'
                ) {
                  g.publisher = detail.publisher;
                  enrichedPublisherCount++;
                  if (samplePublishers.length < 8 && !samplePublishers.includes(detail.publisher)) {
                    samplePublishers.push(detail.publisher);
                  }
                }
                if (typeof detail.koreanSupport === 'boolean') {
                  g.koreanSupport = detail.koreanSupport;
                }
              } catch {
                // Keep fallback publisher
              }
            }),
          );
          await new Promise((r) => setTimeout(r, detailDelayMs));
        }

        return {
          totalCount,
          totalPages,
          enrichedPublisherCount,
          samplePublishers,
          games: allGames,
        };
      },
      {
        baseUrl: SALE_BASE_URL,
        concurrency: PAGE_CONCURRENCY,
        delayMs: PAGE_DELAY_MS,
        detailConcurrency: DETAIL_CONCURRENCY,
        detailDelayMs: DETAIL_DELAY_MS,
        maxPagesLimit: MAX_PAGES_LIMIT,
        cachedDetailMap: cachedDetails,
        publisherFetchLimit: PUBLISHER_FETCH_LIMIT,
      },
    );

    console.log(
      `[1단계] 완료: 스토어 표기 ${scraped.totalCount}건 / ${scraped.totalPages}페이지에서 ${scraped.games.length}개 수집 (신규 배급사 확인 ${scraped.enrichedPublisherCount}개${scraped.samplePublishers.length ? ` · 예시: ${scraped.samplePublishers.join(', ')}` : ''})`,
    );
    return scraped.games;
  } finally {
    await browser.close();
  }
}

/**
 * 2단계: 닌텐도 공식 가격 API(api.ec.nintendo.com)로 50개씩 배치 조회해
 *        정확한 정가·할인가·할인율·세일 마감일(KST) 동기화
 */
async function fetchOfficialPrices(nsuids) {
  const priceMap = new Map();
  const totalBatches = Math.ceil(nsuids.length / PRICE_BATCH_SIZE);

  console.log(
    `[2단계] 공식 가격 API 조회 시작 (${nsuids.length}개 NSUID, 총 ${totalBatches}배치)...`,
  );

  for (let i = 0; i < nsuids.length; i += PRICE_BATCH_SIZE) {
    const batchIdx = Math.floor(i / PRICE_BATCH_SIZE) + 1;
    const chunk = nsuids.slice(i, i + PRICE_BATCH_SIZE);
    const url = `${PRICE_API_BASE_URL}?country=KR&lang=ko&ids=${chunk.join(',')}`;

    let succeeded = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(url, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'SwitchCleanSaleSync/1.0',
          },
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        for (const entry of json.prices ?? []) {
          if (entry && entry.title_id) {
            priceMap.set(String(entry.title_id), entry);
          }
        }
        succeeded = true;
        break;
      } catch (err) {
        if (attempt === 3) {
          console.warn(
            `[2단계] 배치 ${batchIdx}/${totalBatches} 조회 실패 (${err.message}) — 스토어 파싱 가격으로 유지합니다.`,
          );
        } else {
          await sleep(400 * attempt);
        }
      }
    }

    if (batchIdx % 10 === 0 || batchIdx === totalBatches) {
      console.log(
        `[2단계] 진행 중... ${batchIdx}/${totalBatches} 배치 (확인됨 ${priceMap.size}개)`,
      );
    }

    if (succeeded && i + PRICE_BATCH_SIZE < nsuids.length) {
      await sleep(PRICE_DELAY_MS);
    }
  }

  return priceMap;
}

function mergeWithOfficialPrices(scrapedGames, priceMap) {
  const merged = [];
  let apiSyncedCount = 0;
  let expiredSkippedCount = 0;

  for (const game of scrapedGames) {
    const priceInfo = priceMap.get(game.id);
    const cleanThumb = sanitizeHttpUrl(game.thumbnail);
    const cleanStore = sanitizeHttpUrl(game.storeUrl);

    if (priceInfo) {
      const reg = Number(priceInfo.regular_price?.raw_value);
      const disc = Number(priceInfo.discount_price?.raw_value);

      // 공식 API에서 정가는 확인되는데 할인 정보가 없다면 이미 세일이 종료된 상품이므로 제외
      if (
        Number.isFinite(reg) &&
        reg > 0 &&
        (!priceInfo.discount_price || !Number.isFinite(disc) || disc >= reg)
      ) {
        expiredSkippedCount++;
        continue;
      }

      if (Number.isFinite(reg) && Number.isFinite(disc) && reg > 0 && disc < reg) {
        apiSyncedCount++;
        merged.push({
          ...game,
          originalPrice: Math.round(reg),
          salePrice: Math.round(disc),
          discountRate: Math.round(((reg - disc) / reg) * 100),
          saleEndDate: isoToKstDate(priceInfo.discount_price?.end_datetime),
          thumbnail: cleanThumb,
          storeUrl: cleanStore,
        });
        continue;
      }
    }

    // API에 매핑되지 않는 세트·특별 상품은 1단계 스토어 파싱 값을 그대로 유지
    if (game.originalPrice > 0 && game.salePrice > 0 && game.salePrice < game.originalPrice) {
      merged.push({
        ...game,
        thumbnail: cleanThumb,
        storeUrl: cleanStore,
      });
    }
  }

  return { merged, apiSyncedCount, expiredSkippedCount };
}

function writeAtomicJson(targetPath, payload) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tempPath, targetPath);
}

async function main() {
  const startedAt = Date.now();
  const outputPath = parseOutputPath();
  const cachedDetails = loadCachedDetails(outputPath);

  const scrapedGames = await scrapeNintendoKrStore(cachedDetails);
  if (scrapedGames.length === 0) {
    throw new Error('스토어에서 수집된 게임이 0개입니다. 기존 sales.json을 덮어쓰지 않고 종료합니다.');
  }

  const validNsuids = scrapedGames
    .map((g) => g.id)
    .filter((id) => /^700\d{11}$/.test(id));

  const priceMap = await fetchOfficialPrices(validNsuids);
  const { merged, apiSyncedCount, expiredSkippedCount } = mergeWithOfficialPrices(
    scrapedGames,
    priceMap,
  );

  const safeGames = merged.filter((game) => isPubliclySafeTitle(game.title));
  const safetyExcludedCount = merged.length - safeGames.length;

  const payload = {
    updatedAt: formatKstDateTime(Date.now()),
    games: safeGames,
  };

  writeAtomicJson(outputPath, payload);

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `[완료] ${outputPath} 저장 완료 (${elapsedSec}초 소요)\n` +
      `  - 최종 세일 게임: ${safeGames.length}개\n` +
      `  - 공식 API 가격·마감일 동기화: ${apiSyncedCount}개\n` +
      `  - 세일 종료 감지 제외: ${expiredSkippedCount}개\n` +
      `  - 성인·선정적 키워드 원천 제외: ${safetyExcludedCount}개`,
  );
}

main().catch((err) => {
  console.error('[오류] 동기화 실패:', err);
  process.exit(1);
});
