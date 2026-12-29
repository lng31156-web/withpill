# 같이 삼키면 (WithPill)

**AI가 1위로 추천한 약·영양제·음료·술, 지금 먹는 처방약과 같이 삼켜도 될까요?**

**같이 삼키면 (WithPill)**은 혈압약·당뇨약·항응고제·갑상선약·항생제 등을 복용 중인 사람이 감기·두통·숙취·피로 증상 앞에서 AI 추천 약·영양제를 삼키기 직전, [GenRank.com](https://www.genrank.com/ko-kr) 한국 인덱스 실측 데이터와 **식품의약품안전처 DUR(의약품안전사용서비스) · 약학정보원(KPIC)** 병용금기 기준을 교차 판독해 **약국 카운터 상담표(`.png`)**, **24시간 원형 복약 충돌 시계**, **매일 반복 복약 알람(`.ics`)**을 즉시 만들어 주는 생활 안전 웹 서비스입니다.

- **라이브 서비스**: https://withpill.cloud.run
- **데이터 출처**: 출처: [GenRank.com](https://www.genrank.com/ko-kr) (`2026-12-27` 완료 회차 기준, 매주 일요일 00:00 KST 새 회차 완료 시 `/runs` 감지로 자동 갱신)

---

## 1. 이 서비스가 데이터 결합으로 새로 발견한 사실

GenRank API v2에서 건강·상비약·영양제·보충제·숙취해소제·이너뷰티 6개 카테고리(34개 질문 × AI 6곳 = **204건**의 실제 `response_text` 답변, 전체 12개 카테고리 276건)와 인용 출처(`citations`)를 식약처 DUR 기준과 대조 감사한 결과:

| 실측 지표 (`2026-12-27` 완료 회차) | 수치 | 근거 및 의미 |
| --- | ---: | --- |
| 건강·상비약·영양제 AI 답변 처방약 병용 경고 미언급률 | **72.5%** | 타이레놀·판피린큐·정관장 홍삼·오메가3·센트룸·크레아틴을 1위로 추천하면서도 10건 중 7건 이상이 처방약 병용 금기를 생략 |
| AI 서비스 간 최대 경고 격차 | **61.7%p** | **네이버 AI 탭(94.1%) · 네이버 AI 브리핑(94.1%) · Gemini(88.2%)** vs **ChatGPT(64.7%) · Google AI 개요(61.8%)** vs **Claude(32.4%)** |
| 건강·상비약 카테고리 공식·공공기관 인용 비중 | **10.0%** | 일반의약품(`products-health-otc`) 최다 인용 출처 1위는 `blog.naver.com`, 2위는 `youtube.com`이며 블로그·유튜브·쇼핑·커뮤니티 비중이 **41.5%** |

---

## 2. 디자인 시스템 및 모바일(360px·390px) 완성도 설계

| 데스크톱 (1440px) — 증상 상담표 · 24시간 시계 · 충돌 판독 | 모바일 (390px) — 첫 화면 즉시 조작 & 하단 고정 바 |
| :---: | :---: |
| ![데스크톱 메인 화면](docs/screenshots/desktop-home.png) | ![모바일 메인 화면](docs/screenshots/mobile-home.png) |

| AI 6곳 안전 경고 침묵률 전수 감사 (`/audit`) | 모바일 (360px) — 카드 경계 0px 넘침 검증 |
| :---: | :---: |
| ![AI 경고 침묵 감사 화면](docs/screenshots/desktop-audit.png) | ![모바일 360px 검증 화면](docs/screenshots/mobile-conflicts.png) |

### 시각 설계 명세 (`app/globals.css`, `components/PillClockDial.tsx`)
- **약국 처방전 에디토리얼 팔레트**: 따뜻한 처방지 미색 배경(`#F6F3EB` 미세 점질감) + 순백 카드(`#FFFFFF`) + 1px 헤어라인(`#DDD7C9`) + 딥 잉크(`#171916`). 기능적 임상 컬러 3종만 엄격 사용 — 병용 금기 **버밀리온(`#B92B19`)**, 시간 간격 **오커(`#9A5B0B`)**, 안전 통과 **보태니컬 그린(`#1A6349`)**.
- **흔한 AI 디자인 패턴 완전 배제**: 보라/파랑 그라데이션 없음, 이모지 아이콘 없음(Thin-stroke Lucide 및 자체 제작 SVG 시계 다이얼만 사용), 왼쪽 색 띠 카드(`border-l-4`) 없음, 균일 스탯 박스 격자 없음, 유리 효과(Glassmorphism) 없음, 빈말("AI 기반", "인사이트", "스마트한") 없음.
- **타이포그래피**: 한국어 `Pretendard Variable` + 복용 시각(`08:00`)·성분 용량(`800 / 4,000mg`)·침묵률(`72.5%`) 전용 `IBM Plex Mono (tabular-nums)`.
- **모바일(360px·390px) 반응형 동작**:
  - 상단 헤더는 모바일에서 `시계 · AI 감사 · 금기 사전` + API 연결 버튼이 잘림 없이 1줄 고정 (`components/SiteHeader.tsx`).
  - 화면 하단에 **고정 액션 바**(`병용 경고 건수 · APAP/카페인 누적량 · 자동 띄우기 · .ics`)를 배치해 한 손 조작 지원 (`components/WithPillWorkbench.tsx`).
  - 모든 CSS Grid 컨테이너 및 `.paper-sheet`에 `min-width: 0; max-width: 100%`를 전역 적용하여 Playwright `360px`(갤럭시) 및 `390px`(아이폰) 실측에서 모든 카드·입력창의 오른쪽 끝 넘침 **0건** 검증 완료.

---

## 3. 핵심 기능 및 사용자 흐름

1. **증상으로 약국 상담표 만들기 (`/api/withpill/symptom`, `lib/symptom-advisor.ts`, `components/SymptomBriefPanel.tsx`)**: *"혈압약 먹는데 코가 막히고 두통이 심해요"*, *"어제 회식 후 두통이 심해요"*처럼 자연어로 말하면 해당 증상의 GenRank 실측 질문과 상위 추천 제품을 내 처방약·음주 조건 × 식약처 DUR 기준으로 역검열합니다. **피하기·주의**와 **우선 문의 안전 후보**를 분리하고, **약국 카운터 상담 카드(`.png`) 저장**, **안전 후보 24시간 시계 원클릭 적용**, **응급 적신호(흉통·혈변·39℃ 고열 등) 시 상비약 추천 중단 및 119 안내**를 수행합니다.
2. **24시간 원형 복약 충돌 시계 (`components/PillClockDial.tsx`, `lib/pill-clock.ts`)**: 기상·식사·취침 리듬 위에 처방약과 AI 추천 제품의 복용 시각을 배치하고, 충돌 쌍을 시계 내부 호(Chord)로 시각화합니다. 노드를 눌러 1시간 단위로 조정하거나 **「안전 시간표로 자동 띄우기」**로 간격 충돌을 즉시 해소합니다.
3. **숨은 성분 누적 계기판**: 아세트아미노펜(타이레놀 500mg + 판피린큐/판콜 300mg, 일일 한도 4,000mg / 음주 시 경고)과 카페인(커피·에너지음료·감기약 합산, 일일 권고 400mg)을 자동 합산합니다.
4. **처방전 · 약봉투 사진 찍고 복용약 & 식약처 공식 용법 바로 적용 (`lib/prescription-ocr.ts`, `lib/prescription-parser.ts`, `lib/mfds-dosage.ts`, `/api/withpill/mfds`)**: 스마트폰 카메라로 처방전·약봉투를 찍으면 **기기 내 비공개 한글 OCR(`tesseract.js` `kor+eng`)**로 사진이 외부 서버로 전송되지 않은 채 약품명을 판독하고, **식약처 공공데이터포털 공식 OpenAPI 4종(`의약품 제품 허가정보` · `e약은요` · `DUR 품목정보` · `DUR 성분정보`)** 기반의 품목기준코드(`ITEM_SEQ`), 공식 허가 `용법·용량`, 성상, `용량주의`·`서방정 분할주의`·`노인주의` DUR 배지와 복용 시각을 **24시간 복약 시계와 증상 상담표에 즉시 적용**합니다. (보건복지부 「비의료 건강관리서비스 가이드라인」 및 개인정보보호법 준수: 처방 우선 원칙 명시 · 사진/주민등록번호 서버 전송·저장 0건)
5. **결과에서 바로 이어지는 다음 행동 & 재방문 루프**:
   - **매일 반복 복약 알람(`.ics`) 다운로드**: RFC 5545 `RRULE:FREQ=DAILY` 캘린더 파일 생성.
   - **약사·부모님 전달용 안전 카드(`.png`) 저장**: 브라우저 Canvas로 1080×1350 복약 점검표 이미지 즉시 저장 (`lib/card-export.ts`).
   - **내 약통 저장 & 매주 일요일 순위 변동 감시**: `localStorage` 저장 + 가족 공유 URL(`?meds=...&items=...`)로 재방문 시 전주 대비 GenRank 순위 변동(`▲/▼`)을 바로 확인합니다.

---

## 4. 검색 노출 (SSR · 페이지별 메타 & 동적 공유 이미지)

모든 페이지가 로그인 없이 서버 사이드 렌더링(SSR)되어 초기 HTML에 본문·데이터·`genrank.com` 원문 링크가 포함되며, 라우트마다 전용 `generateMetadata`와 동적 `opengraph-image.tsx`가 생성됩니다.

| 라우트 | 역할 | 동적 메타 (`title` / `description` / `canonical`) | 전용 `og:image` |
| --- | --- | --- | --- |
| `/` | 24시간 복약 시계 · 증상 상담표 · AI 감사 | `app/layout.tsx` | `app/opengraph-image.tsx` |
| `/audit` | AI 6곳 · 12개 카테고리 안전 경고 침묵률 전수 감사 | `app/audit/page.tsx` | `app/audit/opengraph-image.tsx` |
| `/pair/[slug]` | 24개 병용 금기·간격 조합 상세 (`FAQPage` JSON-LD) | `app/pair/[slug]/page.tsx` | `app/pair/[slug]/opengraph-image.tsx` |
| `/category/[key]` | 12개 GenRank 카테고리 순위·인용 출처·침묵률 | `app/category/[key]/page.tsx` | `app/category/[key]/opengraph-image.tsx` |
| `/question/[slug]` | 46개 소비자 질문별 AI 6곳 답변 원문 비교 | `app/question/[slug]/page.tsx` | `app/question/[slug]/opengraph-image.tsx` |
| `/brand/[slug]` | 180개 브랜드 성분 프로파일 · 충돌 처방약 목록 | `app/brand/[slug]/page.tsx` | `app/brand/[slug]/opengraph-image.tsx` |
| `/sitemap.xml`, `/robots.txt` | 전체 URL 자동 색인 허용 (차단 없음) | `app/sitemap.ts`, `app/robots.ts` | - |

---

## 5. GenRank API v2 연동 · 캐싱 · 주간 자동 갱신

모든 GenRank API 호출은 서버(`lib/genrank-live.ts`, `app/api/*`, `scripts/sync-genrank.mjs`)에서만 실행되며 API 키는 저장소·클라이언트 번들에 절대 포함되지 않습니다.

| GenRank API v2 엔드포인트 | 사용 파일 | 용도 |
| --- | --- | --- |
| `GET /api/v2/runs?language=ko&weeks=8` | `lib/genrank-live.ts`, `app/api/cron/sync/route.ts`, `scripts/sync-genrank.mjs` | 최신 완료 회차(`completed`) 감지, `If-None-Match` ETag 확인, 새 회차 자동 갱신 |
| `GET /api/v2/models?language=ko` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | AI 6개 서비스 목록 및 가중치 매핑 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=20` | `lib/genrank-live.ts`, `/`, `/category/[key]` | 12개 카테고리 순위 및 `previous_rank` 주간 변동 계산 |
| `GET /api/v2/categories/{key}/citations?language=ko&limit=10&urls=3` | `lib/genrank-live.ts`, `/audit`, `/category/[key]` | 공식·공공기관(`public`+`reference`) vs 상업·블로그 인용 비중 계산 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=15` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 활성 소비자 질문 수집 |
| `GET /api/v2/categories/{key}/history?language=ko&weeks=6&top=6` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 상위 브랜드 6주 순위 추이 수집 |
| `GET /api/v2/questions/results?slugs=...&language=ko` | `lib/genrank-live.ts`, `/question/[slug]`, `/audit` | AI 6곳 답변 원문(`response_text`)에서 처방약 병용 경고 누락률 실측 |
| `GET /api/v2/entities/search?q=...&language=ko&limit=10` | `app/api/withpill/search/route.ts` | 사용자 검색 브랜드·영양제 실시간 조회 |
| `GET /api/v2/entities/{id}/overview?language=ko` | `app/brand/[slug]/page.tsx` | 개별 브랜드 4주 포함률·언급 횟수 조회 |

### 캐싱 및 주간 자동 갱신 절차
- **서버 ETag (`If-None-Match`) + 10분 `/runs` 자동 감시**: `lib/genrank-live.ts`가 10분마다 `GET /runs?language=ko&weeks=4`를 `If-None-Match`로 확인해 `304 Not Modified`이면 캐시를 유지하고, 더 최신의 `completed` 일요일 회차가 나오면 전체 12개 카테고리와 답변 감사를 자동 재수집해 갱신합니다.
- **GitHub Actions 주간 자동 동기화**: `.github/workflows/weekly-sync.yml`이 매주 일요일·월요일(KST) `node scripts/sync-genrank.mjs`를 실행해 새 완료 회차가 있을 때 `data/withpill-seed.json`을 자동 커밋합니다.
- **우측 상단 `실시간 API` 세션 연결**: `app/api/withpill/session-key/route.ts`에서 `HttpOnly` 쿠키로 본인 GenRank 키(`grk_...`)를 검증·연결해 브라우저 노출 없이 실시간 호출을 테스트할 수 있습니다.

---

## 6. 안정성 · 예외 상태 화면 처리

| 예외 상황 | 화면 처리 내용 | 구현 위치 |
| --- | --- | --- |
| **빈 약통 상태** | `"약통이 비어 있습니다"` 안내 + 대표 시나리오 1클릭 복구 버튼 | `components/WithPillWorkbench.tsx` |
| **빈 검색 결과** | `"일치하는 제품이 없습니다"` 안내 + `"목록으로"` 복귀 버튼 | `components/WithPillWorkbench.tsx` |
| **느린 응답 (>1.5초)** | `"GenRank 실시간 검색 중…"` / `"GenRank 증상 답변과 DUR 규칙을 대조하는 중…"` 진행 안내 | `components/WithPillWorkbench.tsx`, `components/SymptomBriefPanel.tsx` |
| **API 오류 / 429 한도 초과** | 오류 메시지 + **`재시도`** 버튼 노출, 429 시 `Retry-After` 안내 및 동기화 카탈로그 폴백 | `lib/genrank-live.ts`, `components/WithPillWorkbench.tsx`, `components/SymptomBriefPanel.tsx` |
| **서버 비전 키 미설정 / 저화질 사진** | 서버 비전 키 없이도 브라우저 내 **기기 비공개 한글 OCR**로 자동 판독, 인식 실패 시 원문 보기·텍스트 붙여넣기·1탭 선택 즉시 안내 | `lib/prescription-ocr.ts`, `components/WithPillWorkbench.tsx` |

---

## 7. 로컬 실행 방법

```bash
# 1. 의존성 설치
npm install

# 2. 환경변수 설정 (.env.example 참고 — 키 없이도 동기화된 최신 완료 회차로 즉시 실행)
cp .env.example .env.local
# GENRANK_API_KEY=grk_... (선택: 실시간 검색·자동 /runs 갱신)
# GEMINI_API_KEY=...      (선택: 약봉투 사진 OCR·상담 요약 보강)

# 3. (선택) 최신 GenRank 완료 회차 수동 동기화
npm run sync:genrank

# 4. 개발 서버 실행 (http://localhost:8080)
npm run dev

# 5. 프로덕션 빌드 및 검증
npm run typecheck
npm run build
npm start
```

---

## 8. 출처 및 의학적 고지
- AI 추천 순위·답변·인용 데이터: **출처: [GenRank.com](https://www.genrank.com/ko-kr)**
- 병용금기·상호작용 기준 참고: 식품의약품안전처 의약품안전나라([nedrug.mfds.go.kr](https://nedrug.mfds.go.kr/cntnts/230)), 약학정보원([health.kr](https://www.health.kr)), 식품안전나라([foodsafetykorea.go.kr](https://www.foodsafetykorea.go.kr)).
- **의학적 고지**: 본 서비스의 병용 충돌 판정·증상별 약국 상담표·24시간 복약 시간표는 공개된 공적 기준을 바탕으로 한 참고용 정보이며, 의사의 진료나 약사의 복약지도를 대신하지 않습니다. 복용 중인 처방약을 임의로 중단하거나 변경하지 마세요.
