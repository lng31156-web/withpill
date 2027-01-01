'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ExternalLink,
  Loader2,
  Plus,
  Search,
} from 'lucide-react';
import { PRESCRIPTION_MEDS } from '@/lib/dur-rules';
import {
  genRankCategoryUrl,
  genRankEntityUrl,
  type CategoryAuditBundle,
  type GenRankRankedBrand,
} from '@/lib/withpill-types';
import ApiStateBanner from './ApiStateBanner';

interface CabinetProductPickerProps {
  categories: Record<string, Omit<CategoryAuditBundle, 'historySeries'>>;
  categoryOrder: string[];
  medIds: string[];
  itemIds: string[];
  liveWeek: string;
  defaultOpen?: boolean;
  onViewClock?: () => void;
  onToggleMed: (id: string) => void;
  onClearMeds: () => void;
  onToggleItem: (item: GenRankRankedBrand) => void;
}

export default function CabinetProductPicker({
  categories,
  categoryOrder,
  medIds,
  itemIds,
  liveWeek,
  defaultOpen = false,
  onViewClock,
  onToggleMed,
  onClearMeds,
  onToggleItem,
}: CabinetProductPickerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [activeCatKey, setActiveCatKey] = useState<string>('products-health-otc');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GenRankRankedBrand[] | null>(null);
  const [searchSource, setSearchSource] = useState<string | null>(null);
  const [searchWarning, setSearchWarning] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchSlow, setSearchSlow] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const activeCategory = categories[activeCatKey] || categories[categoryOrder[0]];

  async function runSearch(queryText: string) {
    const q = queryText.trim();
    if (!q) {
      setSearchResults(null);
      setSearchError(null);
      setSearchWarning(null);
      return;
    }
    setSearchLoading(true);
    setSearchSlow(false);
    setSearchError(null);
    setSearchWarning(null);
    const slowTimer = window.setTimeout(() => setSearchSlow(true), 1500);
    try {
      const res = await fetch(`/api/withpill/search?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      if (!res.ok) {
        setSearchError(json.error || `검색 오류 (HTTP ${res.status})`);
        setSearchResults([]);
      } else {
        setSearchResults(json.items || []);
        setSearchSource(json.source || null);
        setSearchWarning(json.warning || null);
      }
    } catch {
      setSearchError('네트워크 오류로 검색하지 못했습니다. 다시 시도해 주세요.');
      setSearchResults([]);
    } finally {
      window.clearTimeout(slowTimer);
      setSearchLoading(false);
      setSearchSlow(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runSearch(searchQuery);
  }

  function clearSearch() {
    setSearchQuery('');
    setSearchResults(null);
    setSearchError(null);
    setSearchWarning(null);
  }

  return (
    <section
      id="product-picker"
      aria-label="약·영양제·음료 직접 추가"
      className="mt-4 paper-sheet rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[var(--ink)]">
            복용 약 · AI 추천 제품 직접 추가 (처방약 14종 · GenRank 180종)
          </h2>
          <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            현재 선택: 처방약 <strong className="font-mono-num text-[var(--ink)]">{medIds.length}종</strong> · 상비약·영양제·음료{' '}
            <strong className="font-mono-num text-[var(--ink)]">{itemIds.length}종</strong>
          </p>
        </div>
        {onViewClock ? (
          <button
            type="button"
            onClick={onViewClock}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--ink)] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer"
          >
            24시간 시계 · 충돌 확인
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ink)] bg-white px-3 py-1.5 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
          >
            {open ? '목록 접기' : '직접 고르기 · 실시간 검색'}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {(open || defaultOpen) && (
        <div className="mt-4 grid gap-5 border-t border-[var(--hairline)] pt-4 lg:grid-cols-[310px_1fr]">
          {/* LEFT: 14 Korean Chronic Rx Meds + None Option */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-bold text-[var(--ink)]">
                ① 복용 중인 처방약 (선택)
              </h3>
              <button
                type="button"
                onClick={onClearMeds}
                className={`rounded border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                  medIds.length === 0
                    ? 'border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                    : 'border-[var(--hairline-strong)] bg-white text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {medIds.length === 0 ? '처방약 없음 선택됨' : '처방약 없음'}
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {PRESCRIPTION_MEDS.map((med) => {
                const active = medIds.includes(med.id);
                return (
                  <button
                    key={med.id}
                    type="button"
                    onClick={() => onToggleMed(med.id)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--ink)] bg-[var(--ink)] font-semibold text-white'
                        : 'border-[var(--hairline-strong)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white'
                    }`}
                  >
                    {active ? <Check className="h-3 w-3 shrink-0" /> : <Plus className="h-3 w-3 shrink-0 opacity-60" />}
                    <span>{med.name.split(' (')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: GenRank 12-Category Top-15 Catalog + Live Search */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13px] font-bold text-[var(--ink)]">
                ② GenRank 추천 약·영양제·음료 ({liveWeek})
              </h3>
              {activeCategory && (
                <div className="flex items-center gap-2 text-[11px]">
                  <Link
                    href={`/category/${encodeURIComponent(activeCategory.key)}`}
                    className="font-semibold text-[var(--ink)] hover:underline"
                  >
                    카테고리 상세
                  </Link>
                  <a
                    href={genRankCategoryUrl(activeCategory.key)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-[var(--pharmacy)] hover:underline"
                  >
                    GenRank.com 원문
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>

            {/* Live Search Bar */}
            <form onSubmit={handleSearchSubmit} className="mt-2.5 flex gap-2">
              <div className="relative min-w-0 flex-1">
                <label htmlFor="catalog-brand-search" className="sr-only">
                  GenRank 브랜드 검색
                </label>
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
                <input
                  id="catalog-brand-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="제품·브랜드 검색 (예: 타이레놀, 오메가3, 홍삼, 스타벅스)"
                  aria-label="GenRank 브랜드 검색"
                  className="w-full min-h-[40px] rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] py-2 pl-8 pr-3 text-[12.5px] text-[var(--ink)] focus:border-[var(--ink)] focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pharmacy)] focus-visible:ring-offset-1"
                />
              </div>
              <button
                type="submit"
                disabled={searchLoading}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--ink)] px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                {searchLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                검색
              </button>
              {searchResults !== null && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="shrink-0 rounded-lg border border-[var(--hairline-strong)] bg-white px-2.5 py-2 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                >
                  목록으로
                </button>
              )}
            </form>

            {/* Explicit Slow / Error / Warning / Empty States via ApiStateBanner */}
            {searchSlow && (
              <div className="mt-2.5">
                <ApiStateBanner
                  kind="slow"
                  compact
                  title="GenRank 실시간 검색 응답이 평소보다 느립니다."
                  detail="잠시만 기다려 주세요. 응답이 도착하는 대로 바로 표시됩니다."
                />
              </div>
            )}

            {searchError && (
              <div className="mt-2.5">
                <ApiStateBanner
                  kind="error"
                  compact
                  title={searchError}
                  actionLabel="재시도"
                  onAction={() => void runSearch(searchQuery)}
                  secondaryLabel="목록으로"
                  onSecondaryAction={clearSearch}
                />
              </div>
            )}

            {searchWarning && !searchError && (
              <div className="mt-2.5">
                <ApiStateBanner kind="slow" compact title={searchWarning} />
              </div>
            )}

            {searchResults !== null ? (
              <div className="mt-3">
                {searchResults.length === 0 ? (
                  <ApiStateBanner
                    kind="empty"
                    title={`'${searchQuery}'와 일치하는 제품이 없습니다.`}
                    detail="정확한 브랜드명이나 성분명(예: 타이레놀, 판피린, 정관장, 센트룸)으로 다시 검색해 보세요."
                    actionLabel="전체 목록으로 돌아가기"
                    onAction={clearSearch}
                  />
                ) : (
                  <>
                    <p className="mb-2 text-[11px] text-[var(--ink-subtle)]">
                      검색 결과 {searchResults.length}건 ({searchSource === 'live_genrank_search' || searchSource === 'live_api' ? 'GenRank 실시간 API' : '동기화 카탈로그'})
                    </p>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {searchResults.map((item) => {
                        const active = itemIds.includes(item.id);
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[12px] ${
                              active
                                ? 'border-[var(--pharmacy)] bg-[var(--pharmacy-soft)]'
                                : 'border-[var(--hairline)] bg-[var(--paper)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onToggleItem(item)}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-bold text-[var(--ink)]">{item.name}</span>
                                {item.rank > 0 && (
                                  <span className="font-mono-num shrink-0 text-[10.5px] font-bold text-[var(--pharmacy)]">
                                    #{item.rank}
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[10.5px] text-[var(--ink-muted)]">
                                {item.ingredientSummary}
                              </div>
                            </button>
                            <a
                              href={genRankEntityUrl(item.slug)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-[var(--pharmacy)] underline underline-offset-2 hover:text-[var(--ink)]"
                              title={`${item.name} GenRank 브랜드 원문 보기`}
                            >
                              <span>원문</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {categoryOrder.map((ck) => {
                    const cat = categories[ck];
                    if (!cat) return null;
                    const active = ck === activeCatKey;
                    return (
                      <button
                        key={ck}
                        type="button"
                        onClick={() => setActiveCatKey(ck)}
                        className={`shrink-0 rounded-md border px-2.5 py-1 text-[11.5px] font-semibold cursor-pointer ${
                          active
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                            : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {cat.nameKo}
                      </button>
                    );
                  })}
                </div>

                {activeCategory && (
                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-[1.05fr_1fr_1fr]">
                    {activeCategory.rankings.slice(0, 12).map((item) => {
                      const active = itemIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-[12px] ${
                            active
                              ? 'border-[var(--pharmacy)] bg-[var(--pharmacy-soft)]'
                              : 'border-[var(--hairline)] bg-[var(--paper)] hover:border-[var(--ink)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleItem(item)}
                            className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                          >
                            <span className="font-mono-num shrink-0 text-[11px] font-bold text-[var(--pharmacy)]">
                              #{item.rank}
                            </span>
                            <span className="truncate font-semibold text-[var(--ink)]">{item.name}</span>
                          </button>
                          <a
                            href={genRankEntityUrl(item.slug)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-[var(--ink-muted)] underline underline-offset-2 hover:text-[var(--pharmacy)]"
                            aria-label={`${item.name} GenRank 브랜드 원문`}
                          >
                            <span>원문</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
