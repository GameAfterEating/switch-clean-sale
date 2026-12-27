import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Terminal,
  Upload,
  X,
} from 'lucide-react';

interface DataExtractModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerJsonUpload: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const BROWSER_EXTRACTOR_SCRIPT = `(async () => {
  const BASE = 'https://store.nintendo.co.kr/digital/sale';
  const CONCURRENCY = 4;
  const DELAY_MS = 220;

  const parsePrice = (txt) => Number(String(txt || '').replace(/[^\\d]/g, '')) || 0;
  const formatKst = () => {
    const d = new Date(Date.now() + 9 * 3600 * 1000);
    return d.toISOString().slice(0, 16).replace('T', ' ');
  };

  const statusBox = document.createElement('div');
  statusBox.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:999999;background:#111827;color:#fff;padding:12px 16px;border-radius:10px;font:600 13px/1.4 sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)';
  statusBox.textContent = '닌텐도 e숍 세일 목록 분석 중...';
  document.body.appendChild(statusBox);

  const cleanText = (node) => {
    if (!node) return '';
    const clone = node.cloneNode(true);
    clone.querySelectorAll('style, script').forEach((n) => n.remove());
    return (clone.textContent || '').replace(/\\s+/g, ' ').trim();
  };

  const parseDoc = (doc) => {
    const cards = doc.querySelectorAll('.category-product-item, .product-item, li.item.product');
    const items = [];
    cards.forEach((el) => {
      const titleEl = el.querySelector(
        '.category-product-item-title-link, a.product-item-link, .product-item-name a, .category-product-item-title a, .product-item-name, .category-product-item-title, .product-item-details a[href*="/700"]'
      );
      const linkEl =
        titleEl?.closest('a') ||
        el.querySelector('a.category-product-item-title-link, a.product-item-link, a[href*="/700"]');
      const href = linkEl?.getAttribute('href') || '';
      const imgEl = el.querySelector('img.product-image-photo, img');

      let title =
        cleanText(titleEl) ||
        Array.from(el.querySelectorAll('a[href*="/700"]')).map(cleanText).find(Boolean) ||
        (imgEl?.getAttribute('alt') || '').trim() ||
        (linkEl?.getAttribute('title') || '').trim();
      title = title.replace(/\\.[a-z0-9_-]+\\s*\\{[^}]*\\}/gi, '').trim();
      if (!title || !href) return;

      const idMatch = href.match(/(700\\d{11})/);
      const id = idMatch ? idMatch[1] : href.split('/').filter(Boolean).pop() || title;
      const storeUrl = href.startsWith('http') ? href : 'https://store.nintendo.co.kr' + href;

      const oldAttr = el.querySelector('[data-price-type="oldPrice"]')?.getAttribute('data-price-amount');
      const finalAttr = el.querySelector('[data-price-type="finalPrice"]')?.getAttribute('data-price-amount');
      const originalPrice = Number(oldAttr) || parsePrice(el.querySelector('.old-price .price, .price-box .old-price')?.textContent);
      const salePrice = Number(finalAttr) || parsePrice(el.querySelector('.special-price .price, .price-final_price .price, .price')?.textContent);
      const reg = originalPrice > 0 ? originalPrice : salePrice;
      const sale = salePrice > 0 ? salePrice : reg;
      const discountRate = reg > 0 && sale < reg ? Math.round(((reg - sale) / reg) * 100) : 0;

      const thumbnail = imgEl?.getAttribute('data-src') || imgEl?.getAttribute('src') || '';
      const publisher = cleanText(el.querySelector('.category-product-item-publisher, .product-item-publisher')) || 'Nintendo eShop';
      const isSwitch2 =
        /switch\\s*2|스위치\\s*2/i.test(title) ||
        /switch\\s*2|스위치\\s*2/i.test(cleanText(el)) ||
        Boolean(el.querySelector('[class*="switch2"], [class*="switch-2"], img[alt*="Switch 2" i], img[src*="switch2" i], img[src*="switch_2" i]'));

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

  try {
    const firstHtml = await (await fetch(BASE + '?p=1', { credentials: 'include' })).text();
    const firstDoc = new DOMParser().parseFromString(firstHtml, 'text/html');
    const totalText = firstDoc.querySelector('.toolbar-amount, .category-product-list-count')?.textContent || document.body.innerText;
    const totalMatch = totalText.match(/\\/\\s*([\\d,]+)\\s*건|총\\s*([\\d,]+)/);
    const totalCount = totalMatch ? Number((totalMatch[1] || totalMatch[2]).replace(/,/g, '')) : 240;
    const firstItems = parseDoc(firstDoc);
    const perPage = Math.max(firstItems.length, 24);
    const totalPages = Math.max(1, Math.ceil(totalCount / perPage));

    const map = new Map();
    firstItems.forEach((g) => map.set(g.id, g));

    for (let p = 2; p <= totalPages; p += CONCURRENCY) {
      const batch = [];
      for (let k = p; k < p + CONCURRENCY && k <= totalPages; k++) {
        batch.push(
          fetch(BASE + '?p=' + k, { credentials: 'include' })
            .then((r) => r.text())
            .then((html) => parseDoc(new DOMParser().parseFromString(html, 'text/html')))
            .catch(() => [])
        );
      }
      const results = await Promise.all(batch);
      results.flat().forEach((g) => map.set(g.id, g));
      statusBox.textContent = \`수집 중... \${Math.min(p + CONCURRENCY - 1, totalPages)} / \${totalPages} 페이지 (\${map.size}개)\`;
      await new Promise((r) => setTimeout(r, DELAY_MS));
    }

    const payload = { updatedAt: formatKst(), games: Array.from(map.values()) };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sales.json';
    a.click();
    statusBox.textContent = \`완료! \${payload.games.length}개 게임을 sales.json으로 저장했습니다.\`;
    setTimeout(() => statusBox.remove(), 6000);
  } catch (err) {
    statusBox.textContent = '추출 중 오류: ' + err.message;
    setTimeout(() => statusBox.remove(), 6000);
  }
})();`;

const PLAYWRIGHT_AUTOMATION_SCRIPT = `# 프로젝트에 포함된 완성본 스크립트: scripts/daily-sync-playwright.mjs
# 1단계: Playwright(Chromium)로 store.nintendo.co.kr/digital/sale 전체 수집
# 2단계: 닌텐도 공식 가격 API(api.ec.nintendo.com)로 정확한 가격·마감일(D-day) 동기화

# [로컬 PC / 시놀로지 Docker 실행]
npm install -D playwright
npx playwright install chromium
node scripts/daily-sync-playwright.mjs --out public/sales.json

# [GitHub Actions 매일 오전 6시(KST) 자동 실행 워크플로 예시]
# .github/workflows/daily-sales-sync.yml
name: Daily Switch eShop KR Sales Sync
on:
  schedule:
    - cron: '0 21 * * *' # 매일 06:00 KST
  workflow_dispatch:
jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22' }
      - run: npm install playwright --no-save && npx playwright install chromium
      - run: node scripts/daily-sync-playwright.mjs --out public/sales.json`;

export const DataExtractModal: React.FC<DataExtractModalProps> = ({
  isOpen,
  onClose,
  onTriggerJsonUpload,
  onNotify,
}) => {
  const [tab, setTab] = useState<'browser' | 'auto'>('browser');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeCode =
    tab === 'browser' ? BROWSER_EXTRACTOR_SCRIPT : PLAYWRIGHT_AUTOMATION_SCRIPT;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      onNotify('추출 스크립트를 클립보드에 복사했습니다.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify('클립보드 복사에 실패했습니다. 코드 영역을 직접 복사해 주세요.', 'error');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="extract-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-xl dark:border-[#2A313C] dark:bg-[#161B22]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4 dark:border-[#2A313C]">
          <div className="flex items-center gap-2">
            <Download className="h-5 w-5 text-[#E60012]" />
            <h2
              id="extract-modal-title"
              className="text-base font-bold text-[#111827] dark:text-white"
            >
              전체 세일 3,443건 추출 도우미
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="cursor-pointer rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#1F2630] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#E5E7EB] px-4 dark:border-[#2A313C]">
          <button
            type="button"
            onClick={() => {
              setTab('browser');
              setCopied(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3.5 py-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'browser'
                ? 'border-[#E60012] text-[#E60012] dark:border-[#F87171] dark:text-[#F87171]'
                : 'border-transparent text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
            }`}
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>브라우저 즉시 추출 (가장 간편)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('auto');
              setCopied(false);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3.5 py-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'auto'
                ? 'border-[#E60012] text-[#E60012] dark:border-[#F87171] dark:text-[#F87171]'
                : 'border-transparent text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>매일 자동화 (GitHub Actions)</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-[#374151] dark:text-[#D1D5DB]">
          {tab === 'browser' ? (
            <>
              <p className="text-sm text-[#111827] dark:text-[#F3F4F6]">
                본인 PC 브라우저에서는 이미 닌텐도 스토어 보안 인증(AWS WAF)이 통과되어 있으므로, 아래 3단계로{' '}
                <strong>약 30초 만에 전체 세일 목록과 실제 썸네일을 한 번에 추출</strong>할 수 있습니다.
              </p>

              <ol className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 dark:border-[#2A313C] dark:bg-[#0D1117]">
                <li>
                  <strong>1.</strong>{' '}
                  <a
                    href="https://store.nintendo.co.kr/digital/sale"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#E60012] underline-offset-2 hover:underline dark:text-[#F87171]"
                  >
                    <span>한국 닌텐도 스토어 세일 페이지 열기</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
                <li>
                  <strong>2.</strong> 해당 페이지에서 <kbd className="rounded border border-[#D1D5DB] bg-white px-1.5 py-0.5 font-mono text-[11px] dark:border-[#374151] dark:bg-[#161B22]">F12</kbd> → <strong>Console(콘솔)</strong> 탭을 열고 아래 스크립트를 붙여넣어 실행하면 <code className="font-mono font-semibold">sales.json</code>이 자동 다운로드됩니다.
                </li>
                <li className="rounded-md border border-amber-300/70 bg-amber-50/70 px-3 py-2 text-[11.5px] leading-relaxed text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <strong>크롬 브라우저 보안 안내가 뜰 때:</strong> 콘솔(<code className="font-mono font-semibold">&gt;</code>) 입력창에{' '}
                  <code className="rounded bg-white/80 px-1 py-0.5 font-mono font-semibold text-[#111827] dark:bg-black/40 dark:text-amber-100">
                    allow pasting
                  </code>
                  이라고 직접 타이핑한 뒤 <strong>Enter</strong>를 한 번 눌러 주세요. 그다음 복사해 둔 스크립트를{' '}
                  <strong>Ctrl + V</strong>로 붙여넣고 <strong>Enter</strong>를 누르면 바로 추출이 시작됩니다. (최초 1회만 입력하면 이후에는 다시 묻지 않습니다.)
                </li>
                <li>
                  <strong>3.</strong> 내려받은 <code className="font-mono font-semibold">sales.json</code> 파일을 이 대시보드에 불러오면 3,443건 전체에 4중 클린 필터와 자동 무한 스크롤이 즉시 적용됩니다.
                </li>
              </ol>
            </>
          ) : (
            <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 dark:border-[#2A313C] dark:bg-[#0D1117]">
              <p className="font-semibold text-[#111827] dark:text-white">
                Deku Deals · eShop-Prices 같은 해외 사이트의 운영 방식 (2단계 구조)
              </p>
              <p>
                해외 대형 세일 사이트도 매번 스토어 웹페이지를 긁지 않습니다.{' '}
                <strong>1단계</strong>로 주 1회(또는 일 1회) 헤드리스 브라우저(Playwright)로 신규 게임 ID(NSUID)·제목·썸네일만 DB에 쌓아두고,{' '}
                <strong>2단계</strong>로 모아둔 ID 50개씩을 닌텐도 공식 가격 API(<code className="font-mono">api.ec.nintendo.com/v1/price</code>)로 초고속 조회해 가격과 마감일만 갱신합니다.
              </p>
            </div>
          )}

          {/* Code Preview */}
          <div className="overflow-hidden rounded-lg border border-[#E5E7EB] dark:border-[#2A313C]">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F3F4F6] px-3 py-2 dark:border-[#2A313C] dark:bg-[#0D1117]">
              <span className="font-mono text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                {tab === 'browser'
                  ? 'console-extract-sales.js'
                  : 'daily-sync-playwright.mjs'}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#111827] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#374151] dark:bg-[#F3F4F6] dark:text-[#111827] dark:hover:bg-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>스크립트 복사</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-56 overflow-auto bg-[#0D1117] p-3.5 font-mono text-[11px] leading-relaxed text-[#E5E7EB]">
              <code>{activeCode}</code>
            </pre>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3 dark:border-[#2A313C] dark:bg-[#0D1117]">
          <a
            href="https://store.nintendo.co.kr/digital/sale"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] whitespace-nowrap dark:border-[#374151] dark:bg-[#161B22] dark:text-[#F3F4F6] dark:hover:bg-[#1F2630]"
          >
            <span>닌텐도 세일 페이지 열기</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={() => {
              onClose();
              onTriggerJsonUpload();
            }}
            className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg bg-[#E60012] px-3.5 text-xs font-semibold text-white hover:bg-[#CC0010] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>추출한 sales.json 불러오기</span>
          </button>
        </div>
      </div>
    </div>
  );
};
