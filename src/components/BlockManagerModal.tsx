import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Download,
  FileText,
  Plus,
  RotateCcw,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CleanSettingsBackup, SaleGame } from '../types/game';
import { isValidSettingsBackup } from '../utils/filters';

type ModalTab = 'games' | 'keywords' | 'publishers' | 'backup';

export interface BlockedGameRecord {
  id: string;
  title: string;
}

interface BlockManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  allGames: SaleGame[];
  blockedPublishers: string[];
  keywordBlacklist: string[];
  hiddenGameIds: string[];
  blockedGameEntries: BlockedGameRecord[];
  blockedGamesRawText: string;
  favoriteGameIds: string[];
  filterSettings: CleanSettingsBackup['filterSettings'];
  onAddPublisher: (publisher: string) => void;
  onUnblockPublisher: (publisher: string) => void;
  onAddKeyword: (keyword: string) => boolean;
  onRemoveKeyword: (keyword: string) => void;
  onResetKeywords: () => void;
  onUnhideGame: (gameId: string) => void;
  onClearHiddenGames: () => void;
  onImportSettings: (
    backup: Partial<CleanSettingsBackup>,
    options?: { merge?: boolean },
  ) => void;
  onResetAllCleanRules: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const BlockManagerModal: React.FC<BlockManagerModalProps> = ({
  isOpen,
  onClose,
  allGames,
  blockedPublishers,
  keywordBlacklist,
  hiddenGameIds,
  blockedGameEntries,
  blockedGamesRawText,
  favoriteGameIds,
  filterSettings,
  onAddPublisher,
  onUnblockPublisher,
  onAddKeyword,
  onRemoveKeyword,
  onResetKeywords,
  onUnhideGame,
  onClearHiddenGames,
  onImportSettings,
  onResetAllCleanRules,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('games');
  const [publisherInput, setPublisherInput] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [mergeOnImport, setMergeOnImport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const entryTitleById = new Map<string, string>();
  for (const entry of blockedGameEntries) {
    if (entry.title) {
      entryTitleById.set(entry.id, entry.title);
    }
  }

  const hiddenGamesList = hiddenGameIds.map((id) => {
    const found = allGames.find((g) => g.id === id);
    const savedTitle = entryTitleById.get(id);
    return {
      id,
      title: found ? found.title : savedTitle || `게임 ID (${id})`,
      inCurrentSale: Boolean(found),
    };
  });

  const handleDownloadBlockedText = () => {
    const blob = new Blob([blockedGamesRawText], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'blocked-games.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('차단 게임 텍스트 파일(blocked-games.txt)을 다운로드했습니다.');
  };

  const handleExportBackup = () => {
    const entriesForExport = hiddenGameIds.map((id) => {
      const found = allGames.find((g) => g.id === id);
      const savedTitle = entryTitleById.get(id);
      return {
        id,
        title: found ? found.title : savedTitle || '',
      };
    });
    const payload: CleanSettingsBackup = {
      version: 2,
      exportedAt: new Date().toISOString(),
      blockedPublishers,
      keywordBlacklist,
      hiddenGameIds,
      blockedGameEntries: entriesForExport,
      favoriteGameIds,
      filterSettings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const todayStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `eshop-clean-settings-${todayStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('차단 및 필터 설정을 JSON 파일로 백업했습니다.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidSettingsBackup(parsed)) {
        onNotify('올바른 차단 설정 백업 JSON 형식이 아닙니다.', 'error');
        return;
      }
      onImportSettings(parsed, { merge: mergeOnImport });
      onNotify(
        mergeOnImport
          ? '백업 JSON의 차단·찜 목록을 현재 브라우저에 병합했습니다.'
          : '백업 파일에서 차단 및 필터 설정을 복원했습니다.',
      );
    } catch {
      onNotify('JSON 파일을 읽는 중 오류가 발생했습니다.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddPublisherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = publisherInput.trim();
    if (!trimmed) return;
    onAddPublisher(trimmed);
    setPublisherInput('');
  };

  const handleAddKeywordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keywordInput.trim();
    if (!trimmed) return;
    if (onAddKeyword(trimmed)) {
      setKeywordInput('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="block-manager-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-xl dark:border-[#2A313C] dark:bg-[#161B22]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4 dark:border-[#2A313C]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#E60012]" />
            <h2
              id="block-manager-title"
              className="text-base font-bold text-[#111827] dark:text-white"
            >
              관리자 차단 관리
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
        <div className="flex overflow-x-auto border-b border-[#E5E7EB] px-4 dark:border-[#2A313C]">
          {(
            [
              {
                id: 'games',
                label: `차단 게임 (${hiddenGameIds.length})`,
                icon: Ban,
              },
              {
                id: 'keywords',
                label: `금지 키워드 (${keywordBlacklist.length})`,
                icon: Tag,
              },
              {
                id: 'publishers',
                label: `차단 배급사 (${blockedPublishers.length})`,
                icon: ShieldCheck,
              },
              {
                id: 'backup',
                label: '백업 · 복원',
                icon: Download,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3.5 py-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'border-[#E60012] text-[#E60012] dark:border-[#F87171] dark:text-[#F87171]'
                    : 'border-transparent text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'games' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 dark:border-[#2A313C] dark:bg-[#0D1117]">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    브라우저 저장소 (localStorage)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    이 브라우저에만 저장되며, JSON 백업으로 다른 브라우저·기기에 가져올 수 있습니다.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowRawText((prev) => !prev)}
                    className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] whitespace-nowrap dark:border-[#374151] dark:bg-[#161B22] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630]"
                  >
                    <FileText className="h-3 w-3" />
                    <span>{showRawText ? '목록 닫기' : '텍스트 보기'}</span>
                  </button>
                  {hiddenGamesList.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleExportBackup}
                        className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-md bg-[#111827] px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#374151] whitespace-nowrap dark:bg-[#F3F4F6] dark:text-[#111827] dark:hover:bg-white"
                      >
                        <Download className="h-3 w-3" />
                        <span>JSON 백업</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadBlockedText}
                        className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] whitespace-nowrap dark:border-[#374151] dark:bg-[#161B22] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630]"
                      >
                        <Download className="h-3 w-3" />
                        <span>.txt 저장</span>
                      </button>
                      <button
                        type="button"
                        onClick={onClearHiddenGames}
                        className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-[#DC2626] transition-colors hover:bg-red-50 whitespace-nowrap dark:border-red-900/60 dark:bg-[#161B22] dark:text-[#F87171] dark:hover:bg-red-950/40"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>전체 해제</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {showRawText && (
                <pre className="max-h-44 overflow-auto rounded-lg border border-[#E5E7EB] bg-[#0D1117] p-3 font-mono text-[11px] leading-relaxed text-[#E5E7EB] dark:border-[#2A313C]">
                  {blockedGamesRawText.trim().length > 0
                    ? blockedGamesRawText
                    : '(저장된 차단 게임이 없습니다)'}
                </pre>
              )}

              {hiddenGamesList.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#D1D5DB] py-10 text-center text-sm text-[#6B7280] dark:border-[#374151] dark:text-[#9CA3AF]">
                  차단된 게임이 없습니다.
                  <br />
                  <span className="mt-1 block text-xs">
                    게임 카드 하단의 차단 버튼을 누르면 이 브라우저(localStorage)에 즉시 저장됩니다.
                  </span>
                </div>
              ) : (
                <ul className="divide-y divide-[#F3F4F6] rounded-lg border border-[#E5E7EB] dark:divide-[#21262D] dark:border-[#2A313C]">
                  {hiddenGamesList.map((g) => (
                    <li
                      key={g.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#111827] dark:text-[#F3F4F6]">
                          {g.title}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                          ID: {g.id}
                          {!g.inCurrentSale ? ' · 현재 세일 목록 외' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUnhideGame(g.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E5E7EB] px-2.5 py-1 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] whitespace-nowrap dark:border-[#374151] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>차단 해제</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'keywords' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <form onSubmit={handleAddKeywordSubmit} className="flex flex-1 gap-2">
                  <input
                    type="text"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    placeholder="추가할 금지 키워드 입력 (대소문자 무관)..."
                    className="h-9 flex-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#111827] outline-none focus:border-[#E60012] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#F3F4F6]"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[#111827] px-3.5 text-xs font-medium text-white hover:bg-[#374151] whitespace-nowrap dark:bg-[#F3F4F6] dark:text-[#111827] dark:hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>추가</span>
                  </button>
                </form>
                <button
                  type="button"
                  onClick={onResetKeywords}
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E5E7EB] px-3 text-xs font-medium text-[#4B5563] hover:bg-[#F9FAFB] whitespace-nowrap dark:border-[#2A313C] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>기본값 복원</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {keywordBlacklist.length === 0 ? (
                  <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                    등록된 금지 키워드가 없습니다.
                  </p>
                ) : (
                  keywordBlacklist.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-xs font-medium text-[#111827] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#E5E7EB]"
                    >
                      <span>{kw}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveKeyword(kw)}
                        aria-label={`'${kw}' 삭제`}
                        className="cursor-pointer text-[#9CA3AF] hover:text-[#DC2626] dark:hover:text-[#F87171]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'publishers' && (
            <div className="space-y-4">
              <form onSubmit={handleAddPublisherSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={publisherInput}
                  onChange={(e) => setPublisherInput(e.target.value)}
                  placeholder="차단할 배급사명 직접 입력..."
                  className="h-9 flex-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#111827] outline-none focus:border-[#E60012] dark:border-[#2A313C] dark:bg-[#0D1117] dark:text-[#F3F4F6]"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[#111827] px-3.5 text-xs font-medium text-white hover:bg-[#374151] whitespace-nowrap dark:bg-[#F3F4F6] dark:text-[#111827] dark:hover:bg-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>차단 추가</span>
                </button>
              </form>

              {blockedPublishers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#D1D5DB] py-10 text-center text-sm text-[#6B7280] dark:border-[#374151] dark:text-[#9CA3AF]">
                  차단된 배급사가 없습니다.
                  <br />
                  <span className="mt-1 block text-xs">
                    위 입력창에서 배급사명을 직접 추가해 차단할 수 있습니다.
                  </span>
                </div>
              ) : (
                <ul className="divide-y divide-[#F3F4F6] rounded-lg border border-[#E5E7EB] dark:divide-[#21262D] dark:border-[#2A313C]">
                  {blockedPublishers.map((pub) => {
                    const count = allGames.filter((g) => g.publisher === pub).length;
                    return (
                      <li
                        key={pub}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#111827] dark:text-[#F3F4F6]">
                            {pub}
                          </p>
                          <p className="text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
                            현재 목록 내 게임 {count}개
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUnblockPublisher(pub)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E5E7EB] px-2.5 py-1 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] whitespace-nowrap dark:border-[#374151] dark:text-[#D1D5DB] dark:hover:bg-[#1F2630]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>차단 해제</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4 dark:border-[#2A313C] dark:bg-[#0D1117]">
                <h3 className="text-sm font-semibold text-[#111827] dark:text-white">
                  현재 저장된 차단 및 필터 설정
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
                  차단 게임 {hiddenGameIds.length}개 · 금지 키워드{' '}
                  {keywordBlacklist.length}개 · 차단 배급사{' '}
                  {blockedPublishers.length}개 · 찜한 게임 {favoriteGameIds.length}개
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                  차단 게임 제목·ID, 금지 키워드, 차단 배급사, 찜 목록, 필터 설정을 JSON 파일로 내보내 다른 브라우저·PC·모바일에서 그대로 가져올 수 있습니다.
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-[#374151] dark:text-[#D1D5DB]">
                  <input
                    type="checkbox"
                    checked={mergeOnImport}
                    onChange={(e) => setMergeOnImport(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#D1D5DB] accent-[#E60012]"
                  />
                  <span>가져올 때 기존 차단·찜 목록과 병합하기 (체크 해제 시 덮어쓰기)</span>
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#111827] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#374151] dark:bg-[#F3F4F6] dark:text-[#111827] dark:hover:bg-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>설정 JSON 내보내기 (백업)</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] dark:border-[#374151] dark:bg-[#161B22] dark:text-[#F3F4F6] dark:hover:bg-[#1F2630]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>설정 JSON 가져오기 (복원)</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-red-200/80 bg-red-50/50 p-4 dark:border-red-900/50 dark:bg-red-950/20">
                <div>
                  <h3 className="text-sm font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
                    차단 규칙 초기화
                  </h3>
                  <p className="mt-0.5 text-xs text-[#7F1D1D]/80 dark:text-[#FECACA]/75">
                    차단 게임·차단 배급사 목록을 비우고 금지 키워드와 필터를 기본값으로 되돌립니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onResetAllCleanRules}
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-red-300 bg-white px-3 text-xs font-medium text-[#DC2626] hover:bg-red-50 whitespace-nowrap dark:border-red-800 dark:bg-[#161B22] dark:text-[#F87171] dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>초기화</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
