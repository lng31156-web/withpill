# 같이 삼키면 (WithPill)

> **일반의약품 AI 답변 48편에 ‘혈압약’ 언급 0편, 건강 AI 답변 204편에 ‘고지혈증약’ 1편·‘갑상선약’ 1편·‘복용 간격’ 2편** — **GenRank.com API v2 (10개 경로 · 한국·북미·일본 3개국)**가 수집한 **실제 AI 6곳 답변 원문** 위에 **내 처방약 기준 약사 빨간펜 취소선과 식약처 DUR 주석을 실시간으로 긋고**, **안전 재질문 프롬프트 복사 · 빨간펜 첨삭지(`.png`) · 한국 약국 조제 약봉투 4칸 복용표 · 1탭 금기 교체 · 매일 알람(`.ics`)**까지 3초 만에 만드는 웹 서비스입니다.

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

## 2. GenRank.com API v2가 핵심 엔진인 이유 (10개 경로 · 서버 전용 호출)

모든 API 키는 서버 환경변수 또는 `HttpOnly` 세션 쿠키(`app/api/withpill/session-key/route.ts`)에서만 읽으며 브라우저 번들·저장소에 절대 노출하지 않습니다. 처방전 이미지 서버 업로드 경로(`POST /api/withpill/scan`)는 보안 원칙상 차단(`403`/`415`)되어 있으며 모든 OCR은 브라우저 내부(`tesseract.js`)에서만 수행됩니다.

| GenRank API v2 경로 | 사용 파일 | 핵심 역할 |
| --- | --- | --- |
| `GET /api/v2/questions/results?slugs=...&language=ko\|en\|ja` | `lib/redpen-engine.ts`, `components/RedPenAiAuditor.tsx`, `lib/ai-report-card.ts` | **AI 6곳 실제 답변 원문** 위에 내 처방약 기준 **실시간 약사 빨간펜 취소선·식약처 DUR 주석** 생성 & 0편 전수 실측 · AI 6곳 안전 성적표(`A~F`) 채점 |
| `GET /api/v2/categories/{key}/citations?language=ko\|en\|ja` | `scripts/sync-genrank.mjs`, `RedPenAiAuditor.tsx`, `/audit` | **한·미·일 3개국 1탭 AI 비교 스위치** — 한국 포털 블로그 43.8%·유튜브 27.1% vs 북미 의학·공공 75.5% vs 일본 공공 30.6% |
| `GET /api/v2/categories/{key}/graph?language=ko` | `scripts/sync-genrank.mjs`, `RedPenAiAuditor.tsx`, `CrossCountryDiscoveryCard.tsx` | **4주 출처→약품 유입 & 동시 언급 그래프** — 유튜브 인용 추천 2·4위 `판피린티정(9건)`·`판콜(8건)` 및 같은 답변 속 동일 성분 중복 쌍 실측 |
| `GET /api/v2/runs?language=ko&weeks=8` | `lib/genrank-live.ts`, `app/api/cron/sync/route.ts` | 최신 완료 회차 감지, `If-None-Match` ETag + 10분 캐시 자동 갱신 |
| `GET /api/v2/models?language=ko` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 한국 인덱스 AI 6개 서비스(ChatGPT·Claude·Gemini·Google AI 개요·네이버 AI 탭·네이버 AI 브리핑) 매핑 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=20` | `lib/genrank-live.ts`, `/`, `/category/[key]` | 12개 카테고리 180개 제품 순위 및 `previous_rank` 주간 변동 추적 |
| `GET /api/v2/categories/{key}/questions?language=ko\|en\|ja` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 활성 건강·상비약·영양제 소비자 질문 수집 |
| `GET /api/v2/categories/{key}/history?language=ko&weeks=6&top=6` | `lib/genrank-live.ts`, `/category/[key]` | 상위 브랜드 6주 순위 추이 |
| `GET /api/v2/entities/search?q=...&language=ko` | `app/api/withpill/search/route.ts` | 사용자 검색 브랜드·영양제 실시간 조회 |
| `GET /api/v2/entities/{id}/overview?language=ko` | `app/brand/[slug]/page.tsx` | 개별 브랜드 4주 포함률·언급 횟수 조회 |

- **결합 공공 API (식약처 `data.go.kr` 4종)**: `DrugPrdtPrmsnInfoService08`(허가 용법·용량), `DrbEasyDrugInfoService`(e약은요), `DURPrdlstInfoService03`(용량·서방정 분할·노인주의), `DURIrdntInfoService03`(성분 병용금기) — `scripts/sync-mfds.mjs`, `app/api/withpill/mfds/route.ts`.

---

## 3. 일반 검색으로 알 수 없는 GenRank 교차 실측 발견 & 핵심 체험

1. **「0편의 충격」 GenRank 건강 AI 답변 전수 실측 (`scripts/sync-genrank.mjs`, `RedPenAiAuditor.tsx`)**:
   - 일반의약품(감기약·진통제·소화제·비염약) AI 답변 **48편 중 `'혈압약'` 언급 `0편`**, **`'고지혈증약'` `0편`**, **`'복용 간격'` `1편`**.
   - 건강·영양제 AI 답변 **204편 중 72.5%**가 처방약 병용 경고를 누락(네이버 AI **94.1%** 침묵 vs 북미 Google AI 개요 **14.3%** · 일본 Yahoo! JAPAN **0.0%**), `'갑상선약'` **1편** · `'당뇨약'` **1편** · `'복용 간격'` **2편**.
   - GenRank `/graph` 4주 출처 유입 실측에서 **`youtube.com`이 AI에게 추천시킨 2·4위 약이 혈압약 금기 감기약인 `판피린티정(9건)`·`판콜(8건)`**이며, 같은 AI 답변 내 동일 성분 중복 추천(`부루펜↔타이레놀 13건`, `알레그라↔지르텍 13건`, `게보린↔타이레놀 11건`, `판피린↔판콜 11건`)을 식약처 성분 DB로 교차 검증했습니다.
2. **🏆 GenRank AI 6곳 답변 실시간 「약사 빨간펜 교정기」 (`lib/redpen-engine.ts`, `components/RedPenAiAuditor.tsx`)**:
   - 첫 화면 조제 약봉투 상단의 **내 처방약 1탭 선택바(`혈압약·당뇨약·갑상선약·항생제·항응고제·고지혈증약`)**를 바꿀 때마다, **GenRank가 실제 수집한 AI 6곳 답변 문장 위의 빨간펜 취소선과 식약처 DUR 여백 주석이 실시간으로 다시 그려집니다.**
   - 교정 결과에서 **1탭 「AI 안전 재질문 프롬프트 복사」**(ChatGPT·네이버에 바로 붙여넣어 안전한 답을 다시 받는 맞춤 프롬프트), **「빨간펜 첨삭지(`.png`) 저장」**, **「한국 KO ↔ 북미 EN ↔ 일본 JA 3개국 1탭 비교 스위치」**, **「금기 약 1탭 제외 → 안전 4칸 조제 복용표 + 매일 알람(`.ics`)」**까지 끊김 없이 이어집니다.
3. **한·미·일 3개국 출처 격차 (`2026-12-27` / `en·ja 2026-11-29`)**:
   - 일반의약품(`products-health-otc`) 포털 블로그 인용률은 한국 **43.8%**(`#1 blog.naver.com`, 유튜브 포함 **70.9%**)로 **북미(3.8%)의 11.5배, 일본(2.8%)의 15.6배**이며, 공공·의학 출처는 북미 **75.5%**(`GoodRx·WebMD·Mayo Clinic`) vs 한국 **27.1%**입니다. 비타민 의학 출처도 북미 **55.0%** vs 한국 **4.8%**입니다.

---

## 4. 안정성 · GenRank 원문 직결 · Calm Design 약봉투 시스템

- **전 구간 3상태(로딩·오류·빈 결과) 처리**: 전역 [`app/loading.tsx`](app/loading.tsx) · [`app/error.tsx`](app/error.tsx) · [`app/page.tsx`](app/page.tsx) `<Suspense>` 및 하위 5개 라우트(`/audit`, `/category/[key]`, `/brand/[slug]`, `/question/[slug]`, `/pair/[slug]`) 모두 `try/catch` + `ApiStateBanner`(`slow`/`error`/`empty` + 재시도 버튼) 적용.
- **데이터별 GenRank 원문 3종(`/e/` · `/c/` · `/q/`) 100% 명시 링크**: 빈 텍스트 링크 `0건` 검증 완료 — 메인(`/`: **75개**), 감사 보고서(`/audit`: **59개**), 질문 상세(`/question/[slug]`: **32개**), 분야 상세(`/category/[key]`: **25개**), 금기 사전(`/pair/[slug]`: **13개**).
- **Calm Design 약국 조제 약봉투 시스템 ([`.calm-design/DESIGN.md`](.calm-design/DESIGN.md), [`app/globals.css`](app/globals.css))**: `#f3f0e8` · `#ffffff` · `#141916` · `#155e42` · `#b42b1a` · `#94570b`, `Pretendard Variable` + `IBM Plex Mono (tabular-nums)`, `prefers-reduced-motion` 준수, **`320px`·`360px`·`390px`·`768px`·`1440px` 가로 넘침 `0px`** Playwright 자동 검증 완료.
- **검색 노출(SSR · 라우트별 OG)**: 전 라우트 SSR + `generateMetadata` + 라우트별 `opengraph-image.tsx` + `sitemap.xml` + `robots.txt`.

| 데스크톱 조제 약봉투 · 1탭 처방약/안전 전환 · 0편 실측 | GenRank AI 6곳 답변 실시간 약사 빨간펜 교정기 | 모바일 (`390px`, `320px` 가로 넘침 `0px`) |
| :---: | :---: | :---: |
| ![데스크톱 조제 약봉투](https://raw.githubusercontent.com/lng31156-web/withpill/main/docs/screenshots/desktop-home.png) | ![AI 6곳 답변 실시간 약사 빨간펜 교정기](https://raw.githubusercontent.com/lng31156-web/withpill/main/docs/screenshots/ai-report-card.png) | ![모바일 조제 약봉투](https://raw.githubusercontent.com/lng31156-web/withpill/main/docs/screenshots/mobile-home.png) |

---

## 5. 출처 및 법적·의학적 고지
- 출처: [GenRank.com](https://www.genrank.com/ko-kr) · 식품의약품안전처 의약품안전나라([nedrug.mfds.go.kr](https://nedrug.mfds.go.kr)) · 약학정보원([health.kr](https://www.health.kr)).
- 보건복지부 「비의료 건강관리서비스 가이드라인」 준수 참고용 도구이며, 실제 복용량·복용 시점은 의사·약사가 처방전·약봉투에 지시한 용법이 항상 우선합니다.
