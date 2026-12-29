import { PRESCRIPTION_MEDS } from './dur-rules';
import { findMfdsRecordByQuery } from './mfds-dosage';
import type { MfdsDosageRecord } from './mfds-types';

export interface DetectedPrescriptionMed {
  medId: string;
  medName: string;
  matchedToken: string;
  suggestedHour: number;
  timingLabel: string;
  timingSource: 'prescription_ocr' | 'mfds_official_db';
  matchType: 'exact' | 'fuzzy';
  mfds: MfdsDosageRecord | null;
}

export interface DetectedBrandItem {
  itemId: string;
  name: string;
  matchedToken: string;
  mfds: MfdsDosageRecord | null;
}

export interface PrescriptionParseResult {
  detectedMedIds: string[];
  detectedItemIds: string[];
  detectedMeds: DetectedPrescriptionMed[];
  detectedItems: DetectedBrandItem[];
  matchedMedNames: string[];
  unmatchedDrugCandidates: string[];
}

interface RxAliasRule {
  medId: string;
  /** Exact or regex patterns (high confidence) */
  patterns: RegExp[];
  /** Hangul stems (3+ chars) eligible for 1-char OCR fuzzy matching */
  fuzzyStems: string[];
}

/**
 * 대한민국 처방전·조제약 봉투 다빈도 성분명/상품명 180+ 사전
 * (14종 만성·다빈도 처방약 프로파일 매핑)
 */
const RX_ALIAS_RULES: RxAliasRule[] = [
  {
    medId: 'rx-bp-ccb',
    patterns: [
      /암로디핀|압로디핀|노바스크|아모잘탄|아모디핀|엑스포지|세비카|트윈스타|니페디핀|아달라트|레르카니디핀|자니딥|바니디핀|실니디핀|혈압약|고혈압|amlodipine|norvasc|exforge|sevikar|twynsta|nifedipine/i,
    ],
    fuzzyStems: ['암로디핀', '노바스크', '아모잘탄', '아모디핀', '엑스포지', '트윈스타', '니페디핀'],
  },
  {
    medId: 'rx-bp-arb',
    patterns: [
      /발사르탄|로사르탄|로잘탄|카나브|듀카브|텔미사르탄|미카르디스|올메사르탄|올메텍|아질바|이르베사르탄|아프로벨|코자|디오반|아타칸|칸데사르탄|에날라프릴|라미프릴|페린도프릴|valsartan|losartan|telmisartan|olmesartan|candesartan|cozaar|diovan/i,
    ],
    fuzzyStems: ['발사르탄', '로사르탄', '텔미사르탄', '올메사르탄', '칸데사르탄', '카나브정', '미카르디스'],
  },
  {
    medId: 'rx-warfarin',
    patterns: [
      /와파린|쿠마딘|엘리퀴스|아픽사반|자렐토|리바록사반|프라닥사|다비가트란|릭시아나|에독사반|항응고제|혈전약|혈전예방|warfarin|coumadin|eliquis|apixaban|xarelto|rivaroxaban|pradaxa|lixiana|edoxaban/i,
    ],
    fuzzyStems: ['와파린', '엘리퀴스', '아픽사반', '자렐토', '리바록사반', '릭시아나', '프라닥사'],
  },
  {
    medId: 'rx-aspirin',
    patterns: [
      /아스피린프로텍트|아스피린장용|아스피린|아스트릭스|플라빅스|클로피도그렐|플래리스|프레탈|실로스타졸|항혈소판|aspirin|astrix|plavix|clopidogrel|cilostazol/i,
    ],
    fuzzyStems: ['아스피린', '플라빅스', '클로피도그렐', '아스트릭스', '실로스타졸'],
  },
  {
    medId: 'rx-metformin',
    patterns: [
      /메트포르민|메트포민|글루코파지|다이아벡스|자누메트|자누비아|트라젠타|제미메트|제미글로|글리메피리드|아마릴|포시가|자디앙|다파글리플로진|엠파글리플로진|시타글립틴|당뇨약|혈당강하|metformin|glucophage|diabex|janumet|trajenta|forxiga|jardiance/i,
    ],
    fuzzyStems: ['메트포르민', '메트포민', '글루코파지', '다이아벡스', '자누메트', '트라젠타', '제미메트', '글리메피리드'],
  },
  {
    medId: 'rx-statin',
    patterns: [
      /아토르바스타틴|아토바스타틴|리피토|리피논|아토젯|로수바스타틴|크레스토|로수젯|피타바스타틴|리바로|심바스타틴|바이토린|에제티미브|프라바스타틴|고지혈증|스타틴|atorvastatin|rosuvastatin|pitavastatin|simvastatin|lipitor|crestor|rosuzet|atozet/i,
    ],
    fuzzyStems: ['아토르바스타틴', '아토바스타틴', '로수바스타틴', '피타바스타틴', '리피토정', '크레스토', '로수젯정', '고지혈증'],
  },
  {
    medId: 'rx-thyroid',
    patterns: [
      /씬지로이드|신지로이드|씬지록신|신지록신|레보티록신|갑상선호르몬|갑상선약|갑상선|levothyroxine|synthyroid|synthroid/i,
    ],
    fuzzyStems: ['씬지로이드', '신지로이드', '씬지록신', '레보티록신', '갑상선'],
  },
  {
    medId: 'rx-antibiotic-fq',
    patterns: [
      /시프로플록사신|시프로바이|레보플록사신|크라비트|목시플록사신|오플록사신|독시사이클린|바이브라마이신|미노사이클린|미노씬|퀴놀론|테트라사이클린|ciprofloxacin|levofloxacin|moxifloxacin|doxycycline|minocycline/i,
    ],
    fuzzyStems: ['시프로플록사신', '레보플록사신', '독시사이클린', '미노사이클린', '크라비트', '시프로바이'],
  },
  {
    medId: 'rx-antibiotic-gen',
    patterns: [
      /아목시실린|오구멘틴|크라목신|아모크라|아목클란|세파클러|시클러|세픽심|세프포독심|세프디니르|세파드록실|세파렉신|클라리스로마이신|클래리시드|아지스로마이신|지스로맥스|록시스로마이신|항생제|amoxicillin|augmentin|cefaclor|cefixime|clarithromycin|azithromycin/i,
    ],
    fuzzyStems: ['아목시실린', '오구멘틴', '크라목신', '아모크라', '세파클러', '클라리스로마이신', '아지스로마이신'],
  },
  {
    medId: 'rx-ppi',
    patterns: [
      /오메프라졸|에소메프라졸|넥시움|에소메졸|케이캡|테고프라잔|펙수클루|펙수프라잔|라베프라졸|파리에트|판토프라졸|판토록|란소프라졸|란스톤|일라프라졸|놀텍|파모티딘|레바미피드|무코스타|스티렌|알마겔|위장약|식도염|역류성|위산억제|omeprazole|esomeprazole|nexium|rabeprazole|pantoprazole|lansoprazole|tegoprazan|famotidine/i,
    ],
    fuzzyStems: ['에소메프라졸', '오메프라졸', '라베프라졸', '판토프라졸', '란소프라졸', '넥시움정', '케이캡정', '펙수클루', '에소메졸', '무코스타'],
  },
  {
    medId: 'rx-osteoporosis',
    patterns: [
      /알렌드로네이트|포사맥스|맥스마빌|리세드로네이트|악토넬|이반드로네이트|본비바|골다공증|비스포스포네이트|alendronate|fosamax|risedronate|ibandronate|bonviva/i,
    ],
    fuzzyStems: ['알렌드로네이트', '포사맥스', '맥스마빌', '리세드로네이트', '이반드로네이트', '골다공증'],
  },
  {
    medId: 'rx-sleep',
    patterns: [
      /졸피뎀|스틸녹스|졸피람|알프라졸람|자낙스|알프람|로라제팜|아티반|클로나제팜|리보트릴|디아제팜|트리아졸람|할시온|에티졸람|데파스|수면제|수면유도|항불안|신경안정|zolpidem|stilnox|alprazolam|xanax|lorazepam|clonazepam|diazepam/i,
    ],
    fuzzyStems: ['졸피뎀', '스틸녹스', '알프라졸람', '로라제팜', '클로나제팜', '트리아졸람', '디아제팜', '에티졸람'],
  },
  {
    medId: 'rx-iron',
    patterns: [
      /훼로바유|훼로바|볼그레|훼마틴|헤모큐|황산제일철|푸마르산제일철|철분제|빈혈약|철분처방|feroba|ferrous/i,
    ],
    fuzzyStems: ['훼로바유', '볼그레', '훼마틴', '황산제일철'],
  },
  {
    medId: 'rx-allergy',
    patterns: [
      /씨잘|레보세티리진|세티리진|알레그라|펙소페나딘|에바스텔|베포타스틴|타리온|몬테루카스트|싱귤레어|클라리틴|로라타딘|루파핀|알레르기약|비염약|항히스타민|levocetirizine|cetirizine|fexofenadine|allegra|montelukast|singulair|bepotastine/i,
    ],
    fuzzyStems: ['레보세티리진', '세티리진', '펙소페나딘', '베포타스틴', '몬테루카스트', '싱귤레어', '알레그라'],
  },
];

const ITEM_MATCHERS: Array<{ pattern: RegExp; keyHint: string }> = [
  { pattern: /타이레놀|아세트아미노펜|써스펜|타세놀|acetaminophen|tylenol/i, keyHint: '타이레놀' },
  { pattern: /판피린/i, keyHint: '판피린큐' },
  { pattern: /판콜/i, keyHint: '판콜' },
  { pattern: /부루펜|이부프로펜|탁센|나프록센|이지엔|애드빌|덱시부프로펜|ibuprofen|naproxen/i, keyHint: '부루펜' },
  { pattern: /지르텍/i, keyHint: '지르텍' },
  { pattern: /정관장|홍삼/i, keyHint: '정관장' },
  { pattern: /센트룸|종합비타민|멀티비타민/i, keyHint: '센트룸' },
  { pattern: /오메가3|오메가 3|알티지|rTG/i, keyHint: '오메가3' },
  { pattern: /락토핏|유산균|프로바이오틱스/i, keyHint: '락토핏' },
  { pattern: /크레아틴/i, keyHint: '크레아틴' },
  { pattern: /상쾌환|숙취/i, keyHint: '상쾌환' },
  { pattern: /몬스터|레드불|핫식스|에너지드링크/i, keyHint: '몬스터' },
  { pattern: /스타벅스|아메리카노|커피/i, keyHint: '스타벅스' },
  { pattern: /오설록|녹차|홍차/i, keyHint: 'Osulloc' },
  { pattern: /우유|요거트/i, keyHint: '서울우유' },
  { pattern: /맥주|소주|와인|음주|술/i, keyHint: '아사히' },
];

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function formatHourShort(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function inferScheduleFromContext(
  context: string,
  defaultHour: number,
  mfds: MfdsDosageRecord | null
): { hour: number; label: string; source: 'prescription_ocr' | 'mfds_official_db' } {
  if (/취침\s*전|취침\s*직전|자기\s*전|잠자기\s*전|야간|밤/.test(context)) {
    return { hour: 22.5, label: '취침 전 · 22:30', source: 'prescription_ocr' };
  }
  if (/기상\s*직후|기상\s*후|공복|아침\s*식전|식전\s*30분|식전/.test(context)) {
    return { hour: 7, label: '기상·공복 · 07:00', source: 'prescription_ocr' };
  }
  if (/저녁|석식/.test(context) && !/아침|조식/.test(context)) {
    return { hour: 19, label: '저녁 식후 · 19:00', source: 'prescription_ocr' };
  }
  if (/점심|중식/.test(context) && !/아침|조식/.test(context)) {
    return { hour: 12.5, label: '점심 식후 · 12:30', source: 'prescription_ocr' };
  }
  if (/아침|조식|식후\s*30분|식직후|식후/.test(context)) {
    const h = defaultHour >= 18 ? 8.5 : defaultHour;
    return { hour: h, label: `아침 식후 · ${formatHourShort(h)}`, source: 'prescription_ocr' };
  }
  const fallbackHour = defaultHour ?? mfds?.inferredHour ?? 8;
  return {
    hour: fallbackHour,
    label: `식약처 허가 용법 · ${formatHourShort(fallbackHour)}`,
    source: 'mfds_official_db',
  };
}

/**
 * OCR 결과 또는 사용자가 붙여넣은 처방전/약봉투 텍스트에서
 * 14종 처방약 + 복용 시각 + 식약처 공식 허가 용법(MFDS) + GenRank 제품을 정밀 추출합니다.
 */
export function parsePrescriptionText(
  rawText: string,
  itemNames: Array<{ id: string; name: string }>
): PrescriptionParseResult {
  const normalized = rawText.replace(/\r/g, '\n');
  const lines = normalized
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract Hangul tokens (3+ chars) for fuzzy matching OCR typos
  const hangulTokens = Array.from(
    new Set(
      (normalized.match(/[가-힣]{3,14}/g) || []).map((tok) =>
        tok.replace(/(정|캡슐|서방정|장용정|연질캡슐|시럽|산|액|필름코팅정)$/g, '')
      )
    )
  ).filter((t) => t.length >= 3);

  const detectedMeds: DetectedPrescriptionMed[] = [];
  const seenMedIds = new Set<string>();

  for (const rule of RX_ALIAS_RULES) {
    const medMeta = PRESCRIPTION_MEDS.find((m) => m.id === rule.medId);
    if (!medMeta) continue;

    let matchedToken: string | null = null;
    let matchType: 'exact' | 'fuzzy' = 'exact';
    let contextLine = '';

    // 1. Exact regex search line-by-line (preserves dosing context on same/next line)
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      for (const pat of rule.patterns) {
        const m = line.match(pat);
        if (m) {
          const fullWord = line.match(
            new RegExp(`[가-힣A-Za-z0-9]*${m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[가-힣A-Za-z0-9]*(?:\\s*\\d+(?:\\.\\d+)?\\s*(?:mg|mcg|g|밀리그람))?`, 'i')
          );
          matchedToken = (fullWord?.[0] || m[0]).trim();
          contextLine = `${line} ${lines[idx + 1] || ''}`;
          break;
        }
      }
      if (matchedToken) break;
    }

    // 2. Fuzzy 1-char Hangul OCR typo recovery (only if no exact match)
    if (!matchedToken) {
      for (const stem of rule.fuzzyStems) {
        for (const tok of hangulTokens) {
          if (Math.abs(tok.length - stem.length) > 1) continue;
          if (levenshtein(tok, stem) <= 1) {
            matchedToken = `${tok} (보정: ${stem})`;
            matchType = 'fuzzy';
            const lineIdx = lines.findIndex((l) => l.includes(tok));
            contextLine = lineIdx >= 0 ? `${lines[lineIdx]} ${lines[lineIdx + 1] || ''}` : '';
            break;
          }
        }
        if (matchedToken) break;
      }
    }

    if (matchedToken && !seenMedIds.has(rule.medId)) {
      seenMedIds.add(rule.medId);
      const mfds = findMfdsRecordByQuery(matchedToken, rule.medId);
      const sched = inferScheduleFromContext(contextLine, medMeta.defaultHour, mfds);
      detectedMeds.push({
        medId: rule.medId,
        medName: medMeta.name,
        matchedToken,
        suggestedHour: sched.hour,
        timingLabel: sched.label,
        timingSource: sched.source,
        matchType,
        mfds,
      });
    }
  }

  // Match GenRank OTC / supplements / drinks
  const lower = normalized.toLowerCase();
  const detectedItems: DetectedBrandItem[] = [];
  const seenItemIds = new Set<string>();

  for (const m of ITEM_MATCHERS) {
    const match = normalized.match(m.pattern);
    if (!match) continue;
    const found = itemNames.find((it) => it.name.toLowerCase().includes(m.keyHint.toLowerCase()));
    if (found && !seenItemIds.has(found.id)) {
      seenItemIds.add(found.id);
      detectedItems.push({
        itemId: found.id,
        name: found.name,
        matchedToken: match[0],
        mfds: findMfdsRecordByQuery(match[0]) || findMfdsRecordByQuery(found.name),
      });
    }
  }

  for (const it of itemNames) {
    const clean = it.name.split(' (')[0].trim().toLowerCase();
    if (clean.length >= 2 && lower.includes(clean) && !seenItemIds.has(it.id)) {
      seenItemIds.add(it.id);
      detectedItems.push({
        itemId: it.id,
        name: it.name,
        matchedToken: clean,
        mfds: findMfdsRecordByQuery(clean),
      });
    }
  }

  // Collect unmatched drug-like tokens (ending in 정/캡슐/시럽/mg) so user gets full transparency
  const knownSnippets = [
    ...detectedMeds.map((d) => d.matchedToken.toLowerCase()),
    ...detectedItems.map((d) => d.matchedToken.toLowerCase()),
  ];
  const rawDrugWords = normalized.match(/[가-힣]{2,12}(?:서방정|장용정|연질캡슐|캡슐|시럽|정)\b/g) || [];
  const unmatchedDrugCandidates: string[] = [];
  for (const w of rawDrugWords) {
    if (/처방전|안내정|복약정|수정|조정|결정|예정|일정|안정|측정|진정|가정/.test(w)) continue;
    const wl = w.toLowerCase();
    const alreadyKnown = knownSnippets.some((k) => k.includes(wl) || wl.includes(k.split(' ')[0]));
    if (!alreadyKnown && !unmatchedDrugCandidates.includes(w)) {
      unmatchedDrugCandidates.push(w);
    }
  }

  const finalMeds = detectedMeds.slice(0, 8);
  const finalItems = detectedItems.slice(0, 6);

  return {
    detectedMedIds: finalMeds.map((m) => m.medId),
    detectedItemIds: finalItems.map((i) => i.itemId),
    detectedMeds: finalMeds,
    detectedItems: finalItems,
    matchedMedNames: finalMeds.map((m) => m.medName),
    unmatchedDrugCandidates: unmatchedDrugCandidates.slice(0, 5),
  };
}
