# 같이 삼키면 (WithPill)

> **처방약(혈압약·당뇨약·갑상선약·항생제·항응고제·고지혈증약) 복용자가 약국·편의점 앞에서 AI 추천 약을 사기 전 3초** — 실물 **한국 약국 조제 약봉투 UI** 안에서 **100% 기기 내 비공개 처방전 OCR(`tesseract.js`)**, **GenRank.com 한·미·일 3개국 API v2(10개 경로)**, **식약처 4종 공공 OpenAPI(허가용법·e약은요·DUR)**를 결합해 **4칸 복용 시간표(`아침·점심·저녁·취침`) · 금기 약 1탭 안전 전환 · 24시간 간격 재배치 · 내 약 기준 AI 6곳 안전 성적표(`A~F`) · 약봉투 처방지(`.png`) · 매일 알람(`.ics`)**을 즉시 생성하는 웹 서비스입니다.

- **라이브 서비스**: https://withpill.cloud.run (로그인 없이 PC·모바일 즉시 실행)
- **데이터 출처**: 출처: [GenRank.com](https://www.genrank.com/ko-kr) (`2026-12-27` 완료 회차 · 매주 일요일 00:00 KST `/runs` 자동 갱신) · 식품의약품안전처 공공데이터(`data.go.kr`) · 약학정보원(KPIC)

---

## 1. 로컬 실행 방법

```bash
git clone https://github.com/lng31156-web/withpill.git
cd withpill
npm install
cp .env.example .env.local
# 선택 환경변수 (키 없이도 최신 완료 회차 스냅샷 + 브라우저 온디바이스 OCR로 전체 기능 즉시 실행)
# GENRANK_API_KEY=grk_...     # 실시간 /entities/search · /runs 주간 자동 갱신
# DATA_GO_KR_API_KEY=...      # 식약처 4만여 전 품목 실시간 허가 용법·DUR 조회
npm run sync:genrank          # (선택) 최신 GenRank 완료 회차 수동 동기화
npm run dev                   # http://localhost:8080 실행
npm run typecheck && npm run build && npm start
```

---

## 2. 사용한 GenRank.com API v2 경로 (10개 엔드포인트 · 서버 전용 호출)

모든 API 키는 서버 환경변수 또는 `HttpOnly` 세션 쿠키(`app/api/withpill/session-key/route.ts`)에서만 읽으며 브라우저 번들·저장소에 절대 노출하지 않습니다. 처방전 이미지 서버 업로드 경로(`POST /api/withpill/scan`)는 보안 원칙상 `403`으로 차단되어 있으며 모든 OCR은 브라우저 내부에서만 수행됩니다.

| GenRank API v2 경로 | 사용 파일 | 용도 |
| --- | --- | --- |
| `GET /api/v2/runs?language=ko&weeks=8` | `lib/genrank-live.ts`, `app/api/cron/sync/route.ts` | 최신 완료 회차 감지, `If-None-Match` ETag + 10분 캐시 자동 갱신 |
| `GET /api/v2/models?language=ko` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 한국 인덱스 AI 6개 서비스 및 가중치 매핑 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=20` | `lib/genrank-live.ts`, `/`, `/category/[key]` | 12개 카테고리 180개 제품 순위 및 `previous_rank` 주간 변동 추적 |
| `GET /api/v2/categories/{key}/citations?language=ko\|en\|ja` | `scripts/sync-genrank.mjs`, `/`, `/audit` | **한·미·일 3개국** 일반의약품·비타민 출처 유형(블로그·유튜브·쇼핑 vs 공공·의학) 실측 |
| `GET /api/v2/categories/{key}/graph?language=ko` | `scripts/sync-genrank.mjs`, `/`, `CrossCountryDiscoveryCard.tsx` | **4주 동시 언급 그래프** — 같은 AI 답변 내 동일 성분 중복 약물 쌍 & 도메인→약품 유입 경로 |
| `GET /api/v2/categories/{key}/questions?language=ko\|en\|ja` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 활성 소비자 질문 수집 |
| `GET /api/v2/categories/{key}/history?language=ko&weeks=6&top=6` | `lib/genrank-live.ts`, `/category/[key]` | 상위 브랜드 6주 순위 추이 |
| `GET /api/v2/questions/results?slugs=...&language=ko\|en\|ja` | `lib/ai-report-card.ts`, `/`, `/question/[slug]`, `/audit` | AI 답변 원문 처방약 경고 감사 · **내 약 기준 AI 6곳 안전 성적표(`A~F`)** 실시간 채점 |
| `GET /api/v2/entities/search?q=...&language=ko` | `app/api/withpill/search/route.ts` | 사용자 검색 브랜드·영양제 실시간 조회 |
| `GET /api/v2/entities/{id}/overview?language=ko` | `app/brand/[slug]/page.tsx` | 개별 브랜드 4주 포함률·언급 횟수 조회 |

- **결합 공공 API (식약처 `data.go.kr` 4종)**: `DrugPrdtPrmsnInfoService08`(허가 용법·용량), `DrbEasyDrugInfoService`(e약은요), `DURPrdlstInfoService03`(용량·서방정 분할·노인주의), `DURIrdntInfoService03`(성분 병용금기) — `scripts/sync-mfds.mjs`, `app/api/withpill/mfds/route.ts`.

---

## 3. 핵심 차별 기능 & 첫 화면 교차 실측 발견 (`2026-12-27` / `en·ja 2026-11-29`)

1. **조제 약봉투 1탭 안전 행동 루프 (`WithPillWorkbench.tsx`, `ClockScheduleCard.tsx`, `ConflictVerdictCard.tsx`)**:
   - 첫 화면 약봉투 상단의 **내 처방약 1탭 선택바(`혈압약·당뇨약·갑상선약·항생제·항응고제·고지혈증약`)** 또는 비공개 OCR 스캔으로 내 복용 약을 즉시 반영합니다.
   - 병용 금기가 감지되면 기울어진 빨간 검수 도장(`금기 N건`) 옆의 **「금기 약 제외하고 안전 복용표로 전환」** 버튼 한 번으로 위험 약을 제외하고 도장을 녹색 `복용 안전`으로 즉시 전환(`되돌리기` 지원)하거나, 24시간 시계 간격 자동 재배치·가족 공유 처방지(`.png`)·매일 복약 알람(`.ics`)까지 바로 실행합니다.
   - 내 약통을 저장하면 매주 일요일(KST) 새 GenRank 회차마다 **주간 순위 변동(`previous_rank`)**과 AI 6곳 안전 성적표가 자동 재채점됩니다.
2. **내 약 기준 AI 6곳 안전 성적표 (`lib/ai-report-card.ts`, `components/AiSafetyReportCard.tsx`)**:
   - 선택한 처방약 기준으로 **건강 AI 답변 204건**을 대조해 Gemini·Claude·Google AI 개요·ChatGPT·네이버 AI 탭·네이버 AI 브리핑의 맞춤 안전 등급(`A~F`)을 채점하고, 6개 칸 모두에 해당 **GenRank 원문 링크**와 경고 누락 답변 원문 증거·공유 카드(`.png`)를 제공합니다.
3. **첫 화면 공개 · 한·미·일 3개국 출처 격차 & 4주 동시 언급 중복 실측**:
   - 일반의약품(`products-health-otc`) 한국 AI 포털 블로그 인용률은 **43.8%**(`#1 blog.naver.com`)로 **북미(3.8%)의 11.5배, 일본(2.8%)의 15.6배**이며, 공공기관 인용은 한국 **16.7%**로 북미(**32.1%**)·일본(**30.6%**)의 절반 수준입니다. 비타민(`products-health-vitamins`) 의학 출처도 북미 **55.0%** vs 한국 **4.8%**(쇼핑몰 40.5%)입니다.
   - 건강 AI 204건 중 **72.5%**가 처방약 병용 경고를 누락(네이버 AI **94.1%** 침묵 vs 미국 Google AI 개요 **14.3%**·일본 Yahoo! JAPAN **0.0%**), 4주 동시 언급 그래프에서 `부루펜 ↔ 타이레놀`(13건), `알레그라 ↔ 지르텍`(13건), `게보린 ↔ 타이레놀`(11건), `판피린 ↔ 판콜`(11건) 동시 추천을 식약처 성분 DB로 교차 검증했습니다.

---

## 4. 안정성 · GenRank 원문 직결 · Calm Design 약봉투 시스템

- **전 구간 3상태(로딩·오류·빈 결과) 처리**:
  - 전역 [`app/loading.tsx`](app/loading.tsx)(로딩 스켈레톤 + 안내 배너)와 [`app/error.tsx`](app/error.tsx)(오류 복구 바운더리)를 배치하고, 메인 진입부 [`app/page.tsx`](app/page.tsx)(`<Suspense>` + `ApiStateBanner`)와 5개 하위 라우트(`/audit`, `/category/[key]`, `/brand/[slug]`, `/question/[slug]`, `/pair/[slug]`) 모두 `try/catch` + `ApiStateBanner`(`slow`/`error`/`empty` + 재시도 버튼)로 방어합니다.
  - 클라이언트 기능(`WithPillWorkbench`, `ConflictVerdictCard`, `CabinetProductPicker`, `SymptomBriefPanel`, `PrescriptionScannerCard`) 전 구간에서도 1.5초 초과 지연(`slow`), API 오류(`error`), 빈 결과(`empty`) 상태를 명시합니다.
- **데이터별 GenRank 원문 3종(`/e/` · `/c/` · `/q/`) 100% 명시 링크**:
  - 아이콘만 있는 빈 텍스트 링크를 전수 제거(`emptyCount: 0`)하고, 메인(`/`: 69개), 감사 보고서(`/audit`: 59개), 질문 상세(`/question/[slug]`: 30개), 분야 상세(`/category/[key]`: 25개), 금기 사전(`/pair/[slug]`: 13개) 전 페이지의 모든 브랜드·수치·AI 성적표 칸 옆에 텍스트가 있는 GenRank 원문 링크와 측정 주(`2026-12-27`)를 직결했습니다.
- **Calm Design 약국 조제 약봉투 시스템 ([`.calm-design/DESIGN.md`](.calm-design/DESIGN.md), [`app/globals.css`](app/globals.css))**:
  - 웜 스톤 데스크(`#f3f0e8`) · 백색 조제 봉투(`#ffffff`) · Off-Black 잉크(`#141916`, Pure Black 미사용) · 약국 그린(`#155e42`) · 버밀리온 금기(`#b42b1a`) · 오커 간격(`#94570b`), `Pretendard Variable` + `IBM Plex Mono (tabular-nums)`, `prefers-reduced-motion` 준수, 전 주요 버튼 `44px+` 터치 영역, **`320px`·`360px`·`390px`·`768px`·`1440px` 가로 넘침 `0px`** Playwright 자동 검증 완료.
- **검색 노출(SSR · 라우트별 OG)**: `/` (`?meds=` 동적 메타 포함), `/audit`, `/pair/[slug]`, `/category/[key]`, `/question/[slug]`, `/brand/[slug]` 전 라우트 SSR + `generateMetadata` + 라우트별 `opengraph-image.tsx` + `sitemap.xml` + `robots.txt`.

| 데스크톱 조제 약봉투 · 1탭 처방약/안전 전환 · 주간 변동 | 절취선 아래 AI 6곳 안전 성적표 · 3개국/동시추천 교차 실측 | 모바일 (`390px`, `320px` 가로 넘침 `0px`) |
| :---: | :---: | :---: |
| ![데스크톱 조제 약봉투](https://raw.githubusercontent.com/lng31156-web/withpill/main/docs/screenshots/desktop-home.png) | ![AI 6곳 안전 성적표 및 3개국 실측](https://raw.githubusercontent.com/lng31156-web/withpill/main/docs/screenshots/ai-report-card.png) | ![모바일 조제 약봉투](https://raw.githubusercontent.com/lng31156-web/withpill/main/docs/screenshots/mobile-home.png) |

---

## 5. 출처 및 법적·의학적 고지
- 출처: [GenRank.com](https://www.genrank.com/ko-kr) · 식품의약품안전처 의약품안전나라([nedrug.mfds.go.kr](https://nedrug.mfds.go.kr)) · 약학정보원([health.kr](https://www.health.kr)).
- 보건복지부 「비의료 건강관리서비스 가이드라인」 준수 참고용 도구이며, 실제 복용량·복용 시점은 의사·약사가 처방전·약봉투에 지시한 용법이 항상 우선합니다.
