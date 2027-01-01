'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { KeyRound, X, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';
import { genRankHomeUrl } from '@/lib/withpill-types';

const NAV_ITEMS = [
  { href: '/', label: '복약 시계' },
  { href: '/audit', label: 'AI 경고 누락 감사' },
  { href: '/pair/tylenol-and-alcohol', label: '주요 금기 사전' },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [keyStatus, setKeyStatus] = useState<{
    state: 'idle' | 'loading' | 'ok' | 'error';
    message?: string;
  }>({ state: 'idle' });

  async function handleSaveKey(e: React.FormEvent) {
    e.preventDefault();
    setKeyStatus({ state: 'loading', message: 'GenRank /runs 엔드포인트로 키를 확인하는 중…' });
    try {
      const res = await fetch('/api/withpill/session-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKeyInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setKeyStatus({ state: 'error', message: data.error || '키 확인에 실패했습니다.' });
        return;
      }
      setKeyStatus({
        state: 'ok',
        message: `연결 완료 (${data.latestWeek || '최신'} 회차 · 잔여 일일 쿼터 ${data.quotaRemaining ?? '-'})`,
      });
      setApiKeyInput('');
    } catch {
      setKeyStatus({ state: 'error', message: '네트워크 오류로 키를 확인하지 못했습니다.' });
    }
  }

  async function handleClearKey() {
    await fetch('/api/withpill/session-key', { method: 'DELETE' });
    setKeyStatus({ state: 'idle', message: '세션 키 연결이 해제되었습니다.' });
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b-[1.5px] border-[var(--ink)] bg-[var(--masthead)]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-2 sm:gap-2 sm:px-6">
          <Link href="/" className="flex min-h-[44px] items-center gap-1.5 sm:gap-2.5 group shrink-0">
            <svg
              width="24"
              height="24"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0 sm:h-[26px] sm:w-[26px]"
            >
              <circle cx="14" cy="14" r="12.5" stroke="#151b17" strokeWidth="1.6" fill="#ffffff" />
              <path d="M14 5.5V14L19.5 17.2" stroke="#151b17" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="14" cy="14" r="2" fill="#b92b19" />
              <path d="M5.5 14A8.5 8.5 0 0 1 14 5.5" stroke="#b92b19" strokeWidth="2.3" strokeLinecap="round" />
            </svg>
            <div className="leading-tight">
              <span className="block whitespace-nowrap text-[14px] sm:text-[15px] font-black tracking-tight text-[var(--ink)]">
                같이 삼키면
              </span>
              <span className="hidden sm:block text-[11px] text-[var(--ink-subtle)] tracking-tight">
                약국 가기 전 3초 조제 검수표
              </span>
            </div>
          </Link>

          <nav aria-label="주 메뉴" className="flex items-center gap-0.5 sm:gap-3 shrink-0">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href.split('/').slice(0, 2).join('/'));
              const mobileShort =
                item.href === '/' ? '검수표' : item.href === '/audit' ? 'AI 감사' : '금기 사전';
              const desktopLabel =
                item.href === '/' ? '조제 검수표' : item.label;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex min-h-[44px] items-center whitespace-nowrap px-1 sm:px-2 text-[11.5px] sm:text-[13px] transition-colors ${
                    active
                      ? 'font-extrabold text-[var(--ink)] underline decoration-2 underline-offset-4'
                      : 'font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span className="sm:hidden">{mobileShort}</span>
                  <span className="hidden sm:inline">{desktopLabel}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setKeyModalOpen(true)}
              className="ml-0.5 inline-flex min-h-[40px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[3px] border-[1.5px] border-[var(--ink)] bg-white px-2 sm:px-2.5 text-[12px] font-bold text-[var(--ink)] hover:bg-[var(--surface-tint)] transition-colors cursor-pointer"
              title="내 GenRank API 키로 실시간 검색 테스트"
              aria-label="실시간 GenRank API 연결"
            >
              <KeyRound className="h-3.5 w-3.5 text-[var(--pharmacy)]" strokeWidth={1.8} />
              <span className="hidden md:inline">실시간 API</span>
            </button>
          </nav>
        </div>
      </header>

      {keyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d120f]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-key-title"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--hairline-strong)] bg-white p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--hairline)] pb-3">
              <div>
                <h2 id="session-key-title" className="text-[16px] font-bold text-[var(--ink)]">
                  GenRank v2 실시간 API 연결
                </h2>
                <p className="mt-0.5 text-[12px] text-[var(--ink-subtle)]">
                  본인 키를 입력하면 HttpOnly 세션 쿠키로 서버에서만 호출되며 브라우저 코드에 노출되지 않습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKeyModalOpen(false)}
                className="rounded-md p-1 text-[var(--ink-subtle)] hover:bg-[var(--parchment)] cursor-pointer"
                aria-label="닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveKey} className="mt-4 space-y-3">
              <label htmlFor="genrank-session-key" className="block">
                <span className="text-[12px] font-medium text-[var(--ink-muted)]">
                  GenRank API 키 (grk_...)
                </span>
                <input
                  id="genrank-session-key"
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="grk_..."
                  autoComplete="off"
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2 text-[13px] font-mono-num text-[var(--ink)] focus:border-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pharmacy)] focus-visible:ring-offset-1"
                />
              </label>

              {keyStatus.message && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-[12px] ${
                    keyStatus.state === 'ok'
                      ? 'border-[var(--pharmacy-border)] bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                      : keyStatus.state === 'error'
                        ? 'border-[var(--vermilion-border)] bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                        : 'border-[var(--hairline)] bg-[var(--parchment)] text-[var(--ink-muted)]'
                  }`}
                >
                  {keyStatus.state === 'ok' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  )}
                  <span>{keyStatus.message}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a
                  href="https://www.genrank.com/api-key"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--pharmacy)] underline underline-offset-2"
                >
                  무료 키 발급 (GenRank.com)
                  <ExternalLink className="h-3 w-3" />
                </a>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="rounded-lg border border-[var(--hairline)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
                  >
                    해제
                  </button>
                  <button
                    type="submit"
                    disabled={keyStatus.state === 'loading' || !apiKeyInput.trim()}
                    className="min-h-[40px] rounded-lg bg-[var(--ink)] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:opacity-40 cursor-pointer"
                  >
                    {keyStatus.state === 'loading' ? '확인 중…' : '검증 후 연결'}
                  </button>
                </div>
              </div>
            </form>

            <div className="mt-4 border-t border-[var(--hairline)] pt-3 text-[11px] text-[var(--ink-subtle)] leading-relaxed">
              키를 입력하지 않아도 최신 완료 회차의{' '}
              <a
                href={genRankHomeUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                GenRank.com
              </a>{' '}
              실측 인덱스(12개 카테고리 · 180개 제품 · AI 답변 276건 감사)가 즉시 동작합니다.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
