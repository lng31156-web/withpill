'use client';

import { AlertCircle, Clock, Inbox, RotateCcw } from 'lucide-react';

export type ApiStateKind = 'slow' | 'empty' | 'error';

interface ApiStateBannerProps {
  kind: ApiStateKind;
  title: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
}

/**
 * Unified UI state banner for empty results, slow network/API responses, and API/rate-limit errors.
 * Guarantees clear on-screen feedback and recovery controls across search, symptom, MFDS, and sync flows.
 */
export default function ApiStateBanner({
  kind,
  title,
  detail,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  compact = false,
}: ApiStateBannerProps) {
  const isError = kind === 'error';
  const isSlow = kind === 'slow';

  const containerClass = isError
    ? 'border-[var(--vermilion-border)] bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
    : isSlow
      ? 'border-[var(--ochre-border)] bg-[var(--ochre-soft)] text-[var(--ochre)]'
      : 'border-dashed border-[var(--hairline-strong)] bg-[var(--paper)] text-[var(--ink)]';

  const Icon = isError ? AlertCircle : isSlow ? Clock : Inbox;

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      data-api-state={kind}
      className={`rounded-lg border ${compact ? 'px-3 py-2 text-[12px]' : 'px-3.5 py-3 text-[12.5px]'} ${containerClass}`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2 min-w-0 sm:flex-1">
          <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
          <div className="min-w-0 flex-1 break-keep">
            <p className="font-semibold leading-snug">{title}</p>
            {detail && (
              <p className="mt-0.5 text-[11.5px] leading-relaxed opacity-90">{detail}</p>
            )}
          </div>
        </div>

        {(actionLabel || secondaryLabel) && (
          <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
            {actionLabel && onAction && (
              <button
                type="button"
                onClick={onAction}
                className="inline-flex items-center gap-1 rounded-md border border-current/25 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
              >
                {isError && <RotateCcw className="h-3 w-3" />}
                {actionLabel}
              </button>
            )}
            {secondaryLabel && onSecondaryAction && (
              <button
                type="button"
                onClick={onSecondaryAction}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[var(--ink)] px-2.5 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer"
              >
                {secondaryLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
