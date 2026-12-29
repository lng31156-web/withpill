# 같이 삼키면 (WithPill)

**AI가 1위로 추천한 약·영양제·음료·술, 지금 먹는 처방약과 같이 삼켜도 될까요?**

**같이 삼키면**은 [GenRank.com](https://www.genrank.com/ko-kr) 한국 인덱스의 AI 추천 데이터(일반의약품·비타민·영양제·스포츠 보충제·숙취해소제·커피·차·에너지음료·유제품·술 12개 카테고리)와 **식품의약품안전처 DUR(의약품안전사용서비스) · 약학정보원(KPIC)** 병용금기·상호작용 기준을 교차 판독하여, **24시간 원형 복약 충돌 시계**, **자동 안전 시간표 재배치**, **매일 반복 복약 알람(`.ics`)**, **약사·부모님 전달용 안전 카드(`.png`)**를 즉시 생성하는 웹 서비스입니다.

- **라이브 서비스**: https://withpill.cloud.run (Cloud Run 배포)
- **데이터 출처**: 출처: [GenRank.com](https://www.genrank.com/ko-kr) (`2026-12-27` 완료 회차 기준, 매주 일요일 00:00 KST 새 회차 완료 시 자동 갱신)

---

## 1. 이 서비스가 데이터에서 새로 발견한 사실

GenRank API v2에서 건강·상비약·영양제·보충제·숙취해소제·이너뷰티 6개 카테고리(34개 질문 × AI 6곳 = **204건**의 실제 `response_text` 답변)와 인용 출처(`citations`)를 전수 감사한 결과:

| 지표 (`2026-12-27` 회차 실측) | 수치 | 의미 |
| --- | ---: | --- |
| 건강·상비약·영양제 AI 답변 처방약 병용 경고 미언급률 | **72.5%** | AI가 타이레놀·판피린큐·정관장 홍삼·오메가3·센트룸·크레아틴을 1위로 추천하면서도 10건 중 7건 이상은 처방약 병용 금기를 말하지 않음 |
| AI 서비스 간 최대 경고 격차 | **61.7%p** | **네이버 AI 브리핑(94.1%) · 네이버 AI 탭(94.1%) · Gemini(88.2%)** vs **ChatGPT(64.7%) · Google AI 개요(61.8%)** vs **Claude(32.4%)** |
| 건강·상비약 카테고리 공식·공공기관 인용 비중 | **10.0%** | 일반의약품(`products-health-otc`) 최다 인용 출처 1위는 `blog.naver.com`, 2위는 `youtube.com`이며 블로그·유튜브·쇼핑·커뮤니티 비중이 **41.5%** |

---

## 2. 화면 구성 (데스크톱 & 모바일 390px 실측)

| 데스크톱 (1440px) — 24시간 복약 충돌 시계 & 판독 | 모바일 (390px) — 한 손 조작 & 하단 고정 액션 바 |
| :---: | :---: |
| ![데스크톱 메인 화면](docs/screenshots/desktop-home.png) | ![모바일 메인 화면](docs/screenshots/mobile-home.png) |

| AI 6곳 안전 경고 침묵률 전수 감사 (`/audit`) | 모바일 병용 상세·시간표 조정 화면 |
| :---: | :---: |
| ![AI 경고 침묵 감사 화면](docs/screenshots/desktop-audit.png) | ![모바일 충돌 카드 화면](docs/screenshots/mobile-conflicts.png) |

---

## 3. 핵심 기능 및 사용자 흐름

1. **내 증상 말하기 → GenRank AI 추천 DUR 역검열 & 약국 상담표 (`/api/withpill/symptom`)**: *"혈압약 먹는데 코가 막히고 두통이 심해요"*, *"어제 회식 후 두통이 심해요"*처럼 자연어로 증상을 말하면, 해당 증상의 GenRank 실측 질문(`questions/results`)과 상위 추천 제품을 내 처방약·음주 조건 × 식약처 DUR 기준으로 즉시 역검열합니다. **피해야 할 AI 추천(금기)**과 **우선 문의할 상대적 안전 후보**를 분리해 주고, **약국 카운터 제시용 상담 카드(`.png`) 저장**과 **안전 후보만 24시간 시계에 원클릭 적용**을 지원하며 응급 적신호(흉통·혈변·고열 등) 선별을 포함합니다.
2. **첫 화면 3초 즉시 판독 (`/`)**: 로그인 없이 접속 즉시 4가지 현실 시나리오(`감기 몸살 출근 아침`, `부모님 아침 약통`, `회식 다음 날 두통`, `갑상선약·항생제 아침`) 중 하나를 바로 확인하거나, 14종 처방약과 GenRank 12개 카테고리 180개 추천 제품·실시간 검색 결과를 조합할 수 있습니다.
3. **24시간 원형 복약 충돌 시계 (`PillClockDial`)**: 기상·아침·점심·저녁·취침 리듬 위에 처방약과 AI 추천 제품의 복용 시각을 배치하고, 위험 구간(병용 금기·성분 중복·흡수 방해 간격 미달)을 시계 내부의 충돌 호(Chord)로 시각화합니다. 노드를 눌러 1시간 단위로 직접 옮기거나 **「충돌 없는 24시간 안전 시간표로 자동 띄우기」**를 누르면 간격 충돌을 즉시 해소합니다.
4. **숨은 성분 누적 계기판**: 타이레놀(500mg) + 판피린큐/판콜(300mg)의 아세트아미노펜 누적량(일일 한도 4,000mg / 음주 동반 시 경고)과 스타벅스·몬스터·감기약 속 카페인 합산량(일일 권고 400mg)을 자동 계산합니다.
5. **처방약 봉투 촬영 & 약품명 텍스트 붙여넣기 (`/api/withpill/scan`)**: 스마트폰 카메라로 약봉투를 촬영(Gemini Vision OCR 선택 연동)하거나 약품명을 붙여넣어 약통에 자동 반영합니다.
6. **결과 화면 바로 다음 행동**:
   - **매일 반복 복약 알람(`.ics`) 다운로드**: RFC 5545 `RRULE:FREQ=DAILY` 캘린더 파일을 생성해 아이폰·안드로이드·구글 캘린더에 바로 등록합니다.
   - **약사·부모님 전달용 안전 카드(`.png`) 저장**: 브라우저 Canvas로 1080×1350 복약 점검표와 약사 확인 질문을 즉시 이미지로 저장합니다.
   - **내 약통 저장 & 주간 GenRank 순위 변동 감시**: `localStorage` 저장 + URL 쿼리 공유(`?meds=...&items=...`)를 통해 처방약이 바뀌거나 일요일 GenRank 새 회차가 열릴 때 다시 방문해 순위 변동과 새 경고를 점검합니다.

---

## 4. GenRank API v2 연동 구조 및 자동 갱신

모든 GenRank API 호출은 서버(`lib/genrank-live.ts`, `app/api/*`, `scripts/sync-genrank.mjs`)에서만 실행되며 브라우저 번들이나 저장소에 API 키를 절대 노출하지 않습니다.

| GenRank API v2 엔드포인트 | 사용 위치 | 용도 |
| --- | --- | --- |
| `GET /api/v2/runs?language=ko&weeks=8` | `lib/genrank-live.ts`, `app/api/cron/sync/route.ts`, `scripts/sync-genrank.mjs` | 최신 완료 회차(`completed`) 감지, `If-None-Match` ETag 확인, 새 회차 완료 시 자동 갱신 트리거 |
| `GET /api/v2/models?language=ko` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 한국 인덱스 AI 6개 서비스 목록 및 가중치 매핑 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=20` | `lib/genrank-live.ts`, `/`, `/category/[key]` | 12개 카테고리 상위 제품, `previous_rank` 기반 주간 순위 변동(`▲/▼`) 표시 |
| `GET /api/v2/categories/{key}/citations?language=ko&limit=10&urls=3` | `lib/genrank-live.ts`, `/audit`, `/category/[key]` | 공식·공공기관(`public`+`reference`) vs 블로그·유튜브·쇼핑(`portal`+`social`+`shopping`) 인용 괴리 계산 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=15` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 활성 소비자 질문 목록 수집 |
| `GET /api/v2/categories/{key}/history?language=ko&weeks=6&top=6` | `lib/genrank-live.ts`, `scripts/sync-genrank.mjs` | 건강·영양제 상위 브랜드 6주 순위 추이 수집 |
| `GET /api/v2/questions/results?slugs=...&language=ko` | `lib/genrank-live.ts`, `/question/[slug]`, `/audit` | AI 6곳의 실제 답변 원문(`response_text`)과 인용 도메인에서 처방약 병용 경고 누락률 실측 |
| `GET /api/v2/entities/search?q=...&language=ko&limit=10` | `app/api/withpill/search/route.ts` | 사용자가 직접 입력한 브랜드·영양제·음료 실시간 검색 |
| `GET /api/v2/entities/{id}/overview?language=ko` | `app/brand/[slug]/page.tsx` | 개별 브랜드의 4주 포함률 및 언급 횟수 실시간 조회 |

### 캐싱 및 주간 자동 갱신 정책
- **ETag (`If-None-Match`) + 10분 `/runs` 감시**: 서버가 10분 간격으로 `GET /runs?language=ko&weeks=4`를 `If-None-Match`와 함께 조회합니다. `304 Not Modified`이면 기존 캐시를 유지하고, 더 최신의 `completed` 일요일 회차가 감지되면 자동으로 전체 12개 카테고리와 AI 답변 감사를 재수집해 메모리·임시 캐시를 교체합니다.
- **GitHub Actions 주간 자동 동기화**: `.github/workflows/weekly-sync.yml`이 매주 일요일·월요일(KST)에 `node scripts/sync-genrank.mjs`를 실행해 새 완료 회차가 있을 때 `data/withpill-seed.json`을 자동 갱신합니다.
- **우측 상단 `실시간 API` 세션 연결**: 환경변수가 없는 환경에서도 사용자가 본인 GenRank 키(`grk_...`)를 입력하면 `HttpOnly` 세션 쿠키로 서버에서만 실시간 호출을 테스트할 수 있습니다.

---

## 5. 로컬 실행 방법

```bash
# 1. 의존성 설치
npm install

# 2. 환경변수 설정 (.env.example 참고 — 키 없이도 동기화된 최신 회차 스냅샷으로 실행 가능)
cp .env.example .env.local
# GENRANK_API_KEY=grk_... (선택: 실시간 검색·자동 /runs 갱신)
# GEMINI_API_KEY=...      (선택: 약봉투 사진 OCR 판독)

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

## 6. 출처 및 의학적 고지
- AI 추천 순위·답변·인용 데이터: **출처: [GenRank.com](https://www.genrank.com/ko-kr)** (원본 순위·수치를 변조하지 않고 측정 회차와 원본 링크를 함께 표기합니다.)
- 병용금기·상호작용 기준 참고: 식품의약품안전처 의약품안전나라([nedrug.mfds.go.kr](https://nedrug.mfds.go.kr/cntnts/230)), 약학정보원([health.kr](https://www.health.kr)), 식품안전나라([foodsafetykorea.go.kr](https://www.foodsafetykorea.go.kr)).
- **의학적 고지**: 본 서비스가 제공하는 병용 충돌 판정과 복약 시간표는 공개된 공적 기준을 바탕으로 한 참고용 정보이며, 의사·약사의 전문적인 진료 및 복약지도를 대신하지 않습니다. 복용 중인 처방약을 임의로 중단하거나 변경하지 마세요.
