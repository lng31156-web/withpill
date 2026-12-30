# 같이 삼키면 (WithPill)

> **혈압약·당뇨약·갑상선약 복용자가 약국·편의점 앞에서 AI 추천 약을 사기 전 3초** — 처방전 비공개 OCR(`tesseract.js`)과 **GenRank.com 한·미·일 3개국 API v2 × 식약처 4개 공공 OpenAPI(허가용법·e약은요·DUR)**를 결합해 병용 금기를 역검열하고 24시간 복약 충돌 시계·약국 상담 카드(`.png`)·매일 알람(`.ics`)을 만드는 웹 서비스입니다.

- **라이브 서비스**: https://withpill.cloud.run (로그인 없이 PC·모바일 즉시 실행)
- **데이터 출처**: 출처: [GenRank.com](https://www.genrank.com/ko-kr) (`2026-12-27` 완료 회차 · 매주 일요일 00:00 KST `/runs` 자동 갱신) · 식품의약품안전처 공공데이터(`data.go.kr`) · 약학정보원(KPIC)

---

## 1. 로컬 실행 방법

```bash
git clone https://github.com/lng31156-web/withpill.git
cd withpill
npm install
cp .env.example .env.local
# 선택 환경변수 (키 없이도 최신 완료 회차 스냅샷 + 온디바이스 OCR로 전체 기능 즉시 실행)
# GENRANK_API_KEY=grk_...     # 실시간 /entities/search · /runs 주간 자동 갱신
# DATA_GO_KR_API_KEY=...      # 식약처 4만여 전 품목 실시간 허가 용법·DUR 조회
npm run sync:genrank          # (선택) 최신 GenRank 완료 회차 수동 동기화
npm run dev                   # http://localhost:8080 실행
npm run typecheck && npm run build && npm start
```

---

## 2. 사용한 GenRank.com API v2 경로 (10개 엔드포인트 · 서버 전용 호출)

모든 API 키는 환경변수 또는 `HttpOnly` 세션 쿠키(`app/api/withpill/session-key/route.ts`)에서만 읽으며 브라우저 번들·저장소에 절대 노출하지 않습니다.

| GenRank API v2 경로 | 사용 파일 | 용도 |
| --- | --- | --- |
| `GET /api/v2/runs?language=ko&weeks=8` | `lib/genrank-live.ts`, `app/api/cron/sync/route.ts` | 최신 완료 회차 감지, `If-None-Match` ETag + 10분 캐시 자동 갱신 |
| `GET /api/v2/models?language=ko` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 한국 인덱스 AI 6개 서비스 및 가중치 매핑 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=20` | `lib/genrank-live.ts`, `/`, `/category/[key]` | 12개 카테고리 180개 제품 순위 및 `previous_rank` 주간 변동 추적 |
| `GET /api/v2/categories/{key}/citations?language=ko\|en\|ja` | `scripts/sync-genrank.mjs`, `/`, `/audit` | **한·미·일 3개국** 일반의약품·비타민 출처 유형(블로그·유튜브·쇼핑 vs 공공·의학) 실측 |
| `GET /api/v2/categories/{key}/graph?language=ko` | `scripts/sync-genrank.mjs`, `CrossCountryDiscoveryCard.tsx` | **4주 동시 언급 그래프** — 같은 AI 답변 내 동일 성분 중복 약물 쌍 & 도메인→약품 유입 경로 |
| `GET /api/v2/categories/{key}/questions?language=ko\|en\|ja` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 활성 소비자 질문 수집 |
| `GET /api/v2/categories/{key}/history?language=ko&weeks=6&top=6` | `lib/genrank-live.ts`, `/category/[key]` | 상위 브랜드 6주 순위 추이 |
| `GET /api/v2/questions/results?slugs=...&language=ko\|en\|ja` | `lib/genrank-live.ts`, `/question/[slug]`, `/audit` | AI 답변 원문(`response_text`) 처방약 병용 경고 침묵률 감사 및 증상별 DUR 역검열 |
| `GET /api/v2/entities/search?q=...&language=ko` | `app/api/withpill/search/route.ts` | 사용자 검색 브랜드·영양제 실시간 조회 |
| `GET /api/v2/entities/{id}/overview?language=ko` | `app/brand/[slug]/page.tsx` | 개별 브랜드 4주 포함률·언급 횟수 조회 |

- **결합 공공 API (식약처 `data.go.kr` 4종)**: `DrugPrdtPrmsnInfoService08`(허가 용법·용량), `DrbEasyDrugInfoService`(e약은요), `DURPrdlstInfoService03`(용량·서방정 분할·노인주의), `DURIrdntInfoService03`(성분 병용금기) — `scripts/sync-mfds.mjs`, `app/api/withpill/mfds/route.ts`.

---

## 3. 데이터 결합으로 새로 발견한 실측 사실 (`2026-12-27` / `en·ja 2026-11-29`)

1. **한·미·일 3개국 AI 일반의약품(`products-health-otc`) 출처 격차**: 한국 AI의 포털 블로그 인용률은 **43.8%**(`#1 blog.naver.com`)로 **북미(3.8%)의 11.5배, 일본(2.8%)의 15.6배**이며 유튜브 인용률(**27.1%**)도 일본(2.8%)의 **9.7배**입니다. 반면 공공기관(식약처 vs FDA·PMDA) 인용은 한국 **16.7%**로 북미(**32.1%**)·일본(**30.6%**)의 절반 수준입니다. 비타민(`products-health-vitamins`)에서는 한국이 **쇼핑몰 40.5%**·의학 레퍼런스 **4.8%**인 반면 북미는 의학 레퍼런스 **55.0%(11.5배)**입니다.
2. **건강 AI 답변 204건 중 72.5%가 처방약 병용 경고 누락**: 한국 네이버 AI 탭·브리핑은 **94.1%** 침묵(일반의약품 단독 **75.0%** 침묵)인 반면, 미국 Google AI 개요는 일반의약품 **14.3%** 침묵, 일본 Yahoo! JAPAN은 **0.0%** 침묵(일반 복약 주의 **97.2%** 포함)으로 극명한 차이를 보였습니다.
3. **같은 AI 답변 속 ‘동일 성분 중복 추천 지뢰’ (`/categories/products-health-otc/graph`, 4주 실측)**: `게보린 ↔ 타이레놀`(11건), `판피린 ↔ 판콜`(11건), `판콜S ↔ 판피린큐`(10건) 등 동일 아세트아미노펜 약물이 한 답변 안에 동시 추천되고, 고위험 감기약 유입 1위 출처가 `youtube.com`(150건)으로 확인되었습니다.

---

## 4. 안정성 · 모듈 구조 · 디자인 시스템

- **전용 상태 배너 (`components/ApiStateBanner.tsx`)**: 검색(`CabinetProductPicker.tsx`), 증상 판독(`SymptomBriefPanel.tsx`), 처방전 OCR·식약처 조회(`PrescriptionScannerCard.tsx`), 주간 `/runs` 확인(`WeeklyWatchBar.tsx`), 빈 약통(`WithPillWorkbench.tsx`) 전 구간에서 **빈 결과(`empty`) · 1.5초 초과 느린 응답(`slow`) · API/429 오류(`error` + 재시도 버튼)**를 화면에 명시적으로 안내합니다.
- **처방약 없음 즉시 건너뛰기 + 기기 내 비공개 OCR**: 처방약이 없으면 `처방약 없음 · 건너뛰기` 1탭으로 상비약·음주·성분 중복만 바로 점검하며, 처방전 촬영 시 브라우저 WebAssembly OCR(`lib/prescription-ocr.ts`)로만 판독해 사진이 서버로 전송되지 않습니다(네트워크 이미지 POST `0건`).
- **약국 처방지 디자인 시스템 (`app/globals.css`)**: 미색 처방지(`#F6F3EB`) · 잉크(`#171916`) · 버밀리온 금기(`#B92B19`) · 오커 간격(`#9A5B0B`) · 약국 그린(`#1A6349`), `Pretendard Variable` + `IBM Plex Mono (tabular-nums)`, Playwright `360px`/`390px` 모바일 가로 넘침 **0건** 검증.
- **검색 노출(SSR · 페이지별 OG)**: `/`, `/audit`, `/pair/[slug]`, `/category/[key]`, `/question/[slug]`, `/brand/[slug]` 6개 전 라우트 SSR + `generateMetadata`(`title`, `description`, `openGraph.images`, `twitter.images`) + `sitemap.xml` + `robots.txt`.

| 데스크톱 메인 & 처방전 OCR·식약처 용법 | 모바일 (390px) · 360px 0px 넘침 검증 |
| :---: | :---: |
| ![데스크톱 화면](docs/screenshots/desktop-home.png) | ![모바일 화면](docs/screenshots/mobile-home.png) |

---

## 5. 출처 및 법적·의학적 고지
- 출처: [GenRank.com](https://www.genrank.com/ko-kr) · 식품의약품안전처 의약품안전나라([nedrug.mfds.go.kr](https://nedrug.mfds.go.kr)) · 약학정보원([health.kr](https://www.health.kr)).
- 보건복지부 「비의료 건강관리서비스 가이드라인」 준수 참고용 도구이며, 실제 복용량·복용 시점은 의사·약사가 처방전·약봉투에 지시한 용법이 항상 우선합니다.
