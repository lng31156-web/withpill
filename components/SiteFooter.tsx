import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { genRankHomeUrl } from '@/lib/withpill-types';

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[var(--hairline)] bg-[var(--parchment)]/70">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <p className="text-[14px] font-bold text-[var(--ink)]">같이 삼키면 (WithPill)</p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink-muted)]">
              AI가 1위로 추천한 일반의약품·영양제·음료·술이 지금 복용 중인 처방약과 충돌하는지 확인하고,
              식약처 DUR 및 약학정보원(KPIC) 기준에 맞춰 24시간 안전 복약 시간표를 짜는 생활 안전 도구입니다.
            </p>
          </div>

          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--ink-subtle)]">
              데이터 출처 및 검증 근거
            </p>
            <ul className="mt-2.5 space-y-1.5 text-[12.5px] text-[var(--ink-muted)]">
              <li>
                <a
                  href={genRankHomeUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--ink)] hover:underline"
                >
                  출처: GenRank.com (한국 AI 추천 인덱스 API v2)
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.genrank.com/ko-kr/methodology"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  GenRank.com 측정 방법론 및 주간 회차 안내
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://nedrug.mfds.go.kr/cntnts/230"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  식품의약품안전처 의약품안전나라 (DUR 기준)
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.health.kr"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  약학정보원(KPIC) 의약품 복약지도
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--ink-subtle)]">
              바로가기 · 의학적 안내
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-[var(--ink-muted)]">
              <Link href="/audit" className="hover:underline">
                AI 경고 침묵률 전수 감사
              </Link>
              <Link href="/category/products-health-otc" className="hover:underline">
                일반의약품·상비약
              </Link>
              <Link href="/category/products-health-vitamins" className="hover:underline">
                비타민·영양제
              </Link>
              <Link href="/pair/tylenol-and-alcohol" className="hover:underline">
                타이레놀+음주
              </Link>
              <Link href="/pair/warfarin-and-red-ginseng" className="hover:underline">
                항응고제+홍삼
              </Link>
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-[var(--ink-subtle)]">
              본 서비스의 병용 점검 결과와 24시간 복약 시간표는 식약처·약학정보원 공개 자료를 바탕으로 한
              참고용 정보이며, 의사의 처방이나 약사의 복약지도를 대신하지 않습니다. 복용 중인 처방약을
              임의로 중단하거나 변경하지 마세요.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
