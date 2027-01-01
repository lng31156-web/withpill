'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import ApiStateBanner from '@/components/ApiStateBanner';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Global Next.js App Router error boundary.
 * Surfaces API/network/render failures clearly with an interactive retry action.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    // Keep error details non-sensitive in browser console only
    console.error('WithPill route error:', error?.message);
  }, [error]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-4">
      <ApiStateBanner
        kind="error"
        title="GenRank 데이터 또는 화면을 불러오는 중 오류가 발생했습니다."
        detail={
          error?.message
            ? `오류 내용: ${error.message}`
            : '일시적인 네트워크 또는 API 응답 오류입니다. 잠시 후 다시 시도해 주세요.'
        }
        actionLabel="다시 불러오기"
        onAction={() => reset()}
      />
      <div className="text-[12.5px] text-[var(--ink-muted)]">
        <Link href="/" className="font-bold text-[var(--pharmacy)] underline underline-offset-2">
          약봉투 검수표 첫 화면으로 돌아가기
        </Link>
      </div>
    </div>
  );
}
