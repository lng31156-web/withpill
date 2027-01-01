import ApiStateBanner from '@/components/ApiStateBanner';

/**
 * Global Next.js App Router slow-response / loading UI.
 * Displays an explicit slow/loading notice whenever SSR data loading or GenRank API sync takes time.
 */
export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-5">
      <ApiStateBanner
        kind="slow"
        title="GenRank 최신 회차 데이터와 식약처 복약 기준을 불러오는 중입니다."
        detail="네트워크가 느리거나 실시간 API 응답이 지연되면 잠시 후 최신 동기화 스냅샷으로 자동 전환됩니다."
      />
      <div className="paper-sheet p-5 sm:p-6 space-y-4 animate-pulse">
        <div className="h-5 w-48 rounded bg-[var(--parchment)]" />
        <div className="h-8 w-80 max-w-full rounded bg-[var(--parchment)]" />
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="h-28 rounded bg-[var(--surface-tint)] border border-[var(--hairline)]" />
          <div className="h-28 rounded bg-[var(--surface-tint)] border border-[var(--hairline)]" />
          <div className="h-28 rounded bg-[var(--surface-tint)] border border-[var(--hairline)]" />
          <div className="h-28 rounded bg-[var(--surface-tint)] border border-[var(--hairline)]" />
        </div>
      </div>
    </div>
  );
}
