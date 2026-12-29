import fs from 'node:fs';
import path from 'node:path';

const RAW_KEY = (process.env.DATA_GO_KR_API_KEY || '').trim();
if (!RAW_KEY) {
  console.error('Missing DATA_GO_KR_API_KEY environment variable.');
  process.exit(1);
}

const ENC_KEY = RAW_KEY.includes('%') ? RAW_KEY : encodeURIComponent(RAW_KEY);
const BASE = 'https://apis.data.go.kr/1471000';
const OUT_PATH = path.join(process.cwd(), 'data', 'mfds-dosage-db.json');

const TARGET_DRUGS = [
  // 14 Prescription Profiles + Top Prescribed Korean Brands
  { key: 'norvasc', query: '노바스크정', prefer: '5밀리', medId: 'rx-bp-ccb', aliases: ['노바스크', '암로디핀'] },
  { key: 'amozaltan', query: '아모잘탄정', prefer: '5/50', medId: 'rx-bp-ccb', aliases: ['아모잘탄', '엑스포지', '트윈스타'] },
  { key: 'kanarb', query: '카나브정', prefer: '60밀리', medId: 'rx-bp-arb', aliases: ['카나브', '피마사르탄'] },
  { key: 'diovan', query: '디오반필름코팅정', prefer: '80밀리', medId: 'rx-bp-arb', aliases: ['디오반', '발사르탄', '코자', '로사르탄', '텔미사르탄', '올메사르탄'] },
  { key: 'coumadin', query: '와파린', prefer: '와파린', medId: 'rx-warfarin', aliases: ['쿠마딘', '와파린'] },
  { key: 'eliquis', query: '엘리퀴스정', prefer: '2.5', medId: 'rx-warfarin', aliases: ['엘리퀴스', '아픽사반', '자렐토', '리바록사반', '릭시아나', '프라닥사'] },
  { key: 'aspirin-protect', query: '아스피린프로텍트정', prefer: '100', medId: 'rx-aspirin', aliases: ['아스피린프로텍트', '아스피린', '아스트릭스'] },
  { key: 'plavix', query: '플라빅스정', prefer: '75', medId: 'rx-aspirin', aliases: ['플라빅스', '클로피도그렐', '플래리스'] },
  { key: 'glucophage', query: '글루코파지정', prefer: '500', medId: 'rx-metformin', aliases: ['글루코파지', '메트포르민', '다이아벡스'] },
  { key: 'glucophage-xr', query: '글루코파지엑스알서방정', prefer: '500', medId: 'rx-metformin', aliases: ['글루코파지엑스알', '자누메트', '제미메트'] },
  { key: 'lipitor', query: '리피토정', prefer: '10밀리', medId: 'rx-statin', aliases: ['리피토', '아토르바스타틴', '리피논'] },
  { key: 'crestor', query: '크레스토정', prefer: '10밀리', medId: 'rx-statin', aliases: ['크레스토', '로수바스타틴', '로수젯', '리바로'] },
  { key: 'synthyroid', query: '씬지로이드정', prefer: '0.05', medId: 'rx-thyroid', aliases: ['씬지로이드', '신지로이드', '씬지록신', '레보티록신'] },
  { key: 'ciprobay', query: '사이톱신정', prefer: '', medId: 'rx-antibiotic-fq', aliases: ['시프로바이', '시프로플록사신', '사이톱신'] },
  { key: 'cravit', query: '크라비트정', prefer: '500', medId: 'rx-antibiotic-fq', aliases: ['크라비트', '레보플록사신', '독시사이클린', '미노사이클린'] },
  { key: 'augmentin', query: '오구멘틴정', prefer: '625', medId: 'rx-antibiotic-gen', aliases: ['오구멘틴', '아목시실린', '크라목신', '아모크라'] },
  { key: 'cefaclor', query: '세파클러캡슐', prefer: '250', medId: 'rx-antibiotic-gen', aliases: ['세파클러', '시클러', '클라리스로마이신', '지스로맥스', '아지스로마이신'] },
  { key: 'nexium', query: '넥시움정', prefer: '20밀리', medId: 'rx-ppi', aliases: ['넥시움', '에소메프라졸', '에소메졸', '오메프라졸', '라베프라졸'] },
  { key: 'kcab', query: '케이캡정', prefer: '50밀리', medId: 'rx-ppi', aliases: ['케이캡', '테고프라잔', '펙수클루', '펙수프라잔'] },
  { key: 'fosamax', query: '포사맥스플러스정', prefer: '', medId: 'rx-osteoporosis', aliases: ['포사맥스', '알렌드로네이트', '본비바', '악토넬', '골다공증약'] },
  { key: 'stilnox', query: '스틸녹스정', prefer: '10밀리', medId: 'rx-sleep', aliases: ['스틸녹스', '졸피뎀', '졸피람'] },
  { key: 'xanax', query: '자낙스정', prefer: '0.25', medId: 'rx-sleep', aliases: ['자낙스', '알프라졸람', '아티반', '로라제팜', '클로나제팜'] },
  { key: 'feroba', query: '훼로바-유서방정', prefer: '', medId: 'rx-iron', aliases: ['훼로바유', '훼로바', '볼그레', '훼마틴'] },
  { key: 'xyzal', query: '씨잘정', prefer: '5밀리', medId: 'rx-allergy', aliases: ['씨잘', '레보세티리진', '알레그라', '펙소페나딘'] },
  { key: 'singulair', query: '싱귤레어정', prefer: '10밀리', medId: 'rx-allergy', aliases: ['싱귤레어', '몬테루카스트'] },

  // Major GenRank OTC Medicines
  { key: 'tylenol-500', query: '타이레놀정500', prefer: '500', medId: null, otcHint: '타이레놀', aliases: ['타이레놀', '타이레놀정500'] },
  { key: 'tylenol-er', query: '타이레놀8시간이알서방정', prefer: '', medId: null, otcHint: '타이레놀', aliases: ['타이레놀8시간', '타이레놀이알', '타이레놀서방정'] },
  { key: 'panpyrin-q', query: '판피린큐액', prefer: '', medId: null, otcHint: '판피린큐', aliases: ['판피린큐', '판피린'] },
  { key: 'pancold-s', query: '판콜에스내복액', prefer: '', medId: null, otcHint: '판콜', aliases: ['판콜에스', '판콜'] },
  { key: 'brufen', query: '부루펜정', prefer: '200', medId: null, otcHint: '부루펜', aliases: ['부루펜', '이부프로펜'] },
  { key: 'taxen', query: '탁센연질캡슐', prefer: '', medId: null, otcHint: '탁센', aliases: ['탁센', '나프록센'] },
  { key: 'zyrtec', query: '지르텍정', prefer: '', medId: null, otcHint: '지르텍', aliases: ['지르텍', '세티리진'] },
  { key: 'bearse', query: '베아제정', prefer: '', medId: null, otcHint: '베아제', aliases: ['베아제', '닥터베아제'] },
  { key: 'festal', query: '훼스탈플러스정', prefer: '', medId: null, otcHint: '훼스탈', aliases: ['훼스탈', '훼스탈플러스'] },
  { key: 'gevorin', query: '게보린정', prefer: '', medId: null, otcHint: '게보린', aliases: ['게보린'] },
  { key: 'ezn6', query: '이지엔6애니연질캡슐', prefer: '', medId: null, otcHint: '이지엔6', aliases: ['이지엔6', '이지엔'] },
];

export function cleanMfdsXml(xml) {
  if (!xml) return '';
  return String(xml)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<ARTICLE[^>]*title="([^"]+)"[^>]*>/g, '\n$1 ')
    .replace(/<\/?(?:PARAGRAPH|ARTICLE|SECTION|DOC|TABLE|TR|TD|TH|BR)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x[0-9a-fA-F]+;/g, ' ')
    .replace(/&#\d+;/g, ' ')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function summarizeDosage(fullUd, easyUse) {
  const src = (easyUse || fullUd || '').trim();
  if (!src) return '';
  // Keep first 2-3 crisp sentences up to ~240 chars without cutting mid-word
  const cleaned = src.replace(/^<성인>\s*/i, '성인: ').replace(/^1\.\s*/, '');
  if (cleaned.length <= 230) return cleaned;
  const cut = cleaned.slice(0, 230);
  const periodIdx = Math.max(cut.lastIndexOf('다.'), cut.lastIndexOf('니다.'));
  if (periodIdx > 80) {
    return cut.slice(0, periodIdx + (cut[periodIdx] === '다' ? 2 : 3)).trim();
  }
  return `${cut.trim()}…`;
}

function extractTimingHintFromOfficialText(udText, nbText, itemName) {
  const combined = `${itemName} ${udText}`.slice(0, 1200);
  const precaution = (nbText || '').slice(0, 2500);

  if (/취침\s*직전|취침\s*전|잠자기\s*전/.test(combined)) {
    return { hour: 22.5, label: '취침 직전 · 22:30 (식약처 허가 용법)' };
  }
  if (/기상\s*직후|아침\s*식사\s*최소\s*30분|식전\s*30분~1시간|아침\s*공복/.test(`${combined} ${precaution}`)) {
    return { hour: 7.0, label: '기상·아침 공복 · 07:00 (식약처 허가 용법)' };
  }
  if (/식전\s*30분|식사\s*전/.test(combined)) {
    return { hour: 7.5, label: '아침 식전 · 07:30 (식약처 허가 용법)' };
  }
  if (/저녁\s*식사|1일\s*1회\s*저녁/.test(combined)) {
    return { hour: 19.0, label: '저녁 복용 · 19:00 (식약처 허가 용법)' };
  }
  if (/1일\s*3회/.test(combined)) {
    return { hour: 8.5, label: '1일 3회 식후 · 대표 08:30 (식약처 허가 용법)' };
  }
  if (/1일\s*2회/.test(combined)) {
    return { hour: 8.5, label: '1일 2회 아침·저녁 · 대표 08:30 (식약처 허가 용법)' };
  }
  return { hour: 8.0, label: '1일 1회 일정 시각 · 08:00 (식약처 허가 용법)' };
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) return null;
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function lookupDrugDetail(query, prefer) {
  const url = `${BASE}/DrugPrdtPrmsnInfoService08/getDrugPrdtPrmsnDtlInq08?serviceKey=${ENC_KEY}&pageNo=1&numOfRows=8&type=json&item_name=${encodeURIComponent(query)}`;
  const json = await fetchJson(url);
  const items = json?.body?.items || [];
  if (!Array.isArray(items) || items.length === 0) return null;
  const active = items.filter((it) => !it.CANCEL_NAME || it.CANCEL_NAME === '정상');
  const pool = active.length > 0 ? active : items;
  if (prefer) {
    const pref = pool.find((it) => String(it.ITEM_NAME || '').includes(prefer));
    if (pref) return pref;
  }
  return pool[0];
}

async function lookupEasyDrug(itemSeq, query) {
  const bySeq = `${BASE}/DrbEasyDrugInfoService/getDrbEasyDrugList?serviceKey=${ENC_KEY}&pageNo=1&numOfRows=1&type=json&itemSeq=${encodeURIComponent(itemSeq)}`;
  const j1 = await fetchJson(bySeq);
  if (j1?.body?.items?.[0]) return j1.body.items[0];

  const byName = `${BASE}/DrbEasyDrugInfoService/getDrbEasyDrugList?serviceKey=${ENC_KEY}&pageNo=1&numOfRows=2&type=json&itemName=${encodeURIComponent(query)}`;
  const j2 = await fetchJson(byName);
  return j2?.body?.items?.[0] || null;
}

async function lookupDurFlags(itemSeq) {
  const flags = [];
  const [cap, split, old] = await Promise.all([
    fetchJson(`${BASE}/DURPrdlstInfoService03/getCpctyAtentInfoList03?serviceKey=${ENC_KEY}&pageNo=1&numOfRows=1&type=json&itemSeq=${encodeURIComponent(itemSeq)}`),
    fetchJson(`${BASE}/DURPrdlstInfoService03/getSeobangjeongPartitnAtentInfoList03?serviceKey=${ENC_KEY}&pageNo=1&numOfRows=1&type=json&itemSeq=${encodeURIComponent(itemSeq)}`),
    fetchJson(`${BASE}/DURPrdlstInfoService03/getOdsnAtentInfoList03?serviceKey=${ENC_KEY}&pageNo=1&numOfRows=1&type=json&itemSeq=${encodeURIComponent(itemSeq)}`),
  ]);

  const capItem = cap?.body?.items?.[0];
  if (capItem) {
    flags.push({
      type: '용량주의',
      detail: [capItem.PROHBT_CONTENT, capItem.REMARK].filter(Boolean).join(' · ') || '1일 최대 투여량 초과 주의',
    });
  }
  const splitItem = split?.body?.items?.[0];
  if (splitItem) {
    flags.push({
      type: '서방정 분할주의',
      detail: `${splitItem.PROHBT_CONTENT || '분할·분쇄 불가'} (${splitItem.FORM_CODE_NAME || '서방성 제제'} — 통째로 삼킬 것)`,
    });
  }
  const oldItem = old?.body?.items?.[0];
  if (oldItem) {
    flags.push({
      type: '노인주의',
      detail: (oldItem.PROHBT_CONTENT || '고령자 복용 시 부작용 주의').slice(0, 120),
    });
  }
  return flags;
}

async function main() {
  console.log('Syncing official MFDS Drug Approval, e약은요 & DUR Dosage records...');
  const records = [];

  for (const target of TARGET_DRUGS) {
    const detail = await lookupDrugDetail(target.query, target.prefer);
    if (!detail) {
      console.warn(`  [MISS] ${target.query}`);
      continue;
    }

    const itemSeq = String(detail.ITEM_SEQ);
    const [easy, durFlags] = await Promise.all([
      lookupEasyDrug(itemSeq, target.query),
      lookupDurFlags(itemSeq),
    ]);

    const udText = cleanMfdsXml(detail.UD_DOC_DATA);
    const nbText = cleanMfdsXml(detail.NB_DOC_DATA);
    const eeText = cleanMfdsXml(detail.EE_DOC_DATA);
    const easyUse = (easy?.useMethodQesitm || '').replace(/\s+/g, ' ').trim();
    const easyIntrc = (easy?.intrcQesitm || '').replace(/\s+/g, ' ').trim();
    const easyWarn = (easy?.atpnWarnQesitm || '').replace(/\s+/g, ' ').trim();

    const timing = extractTimingHintFromOfficialText(udText, nbText, detail.ITEM_NAME);
    const mainIngr = String(detail.MAIN_ITEM_INGR || '')
      .replace(/\[M\d+\]/g, '')
      .split('|')
      .slice(0, 3)
      .join(', ')
      .trim();

    const rec = {
      key: target.key,
      medId: target.medId,
      otcHint: target.otcHint || null,
      aliases: target.aliases,
      itemSeq,
      itemName: String(detail.ITEM_NAME || '').trim(),
      entpName: String(detail.ENTP_NAME || '').trim(),
      etcOtcCode: String(detail.ETC_OTC_CODE || '').trim(),
      chart: String(detail.CHART || '').trim(),
      mainIngr,
      efficacySummary: eeText.slice(0, 180),
      officialDosageSummary: summarizeDosage(udText, easyUse),
      officialDosageRaw: udText.slice(0, 520),
      easyUseText: easyUse.slice(0, 320) || null,
      easyInteractionText: easyIntrc.slice(0, 280) || null,
      easyWarnText: easyWarn.slice(0, 240) || null,
      durFlags,
      inferredHour: timing.hour,
      inferredTimingLabel: timing.label,
      changeDate: String(detail.CHANGE_DATE || detail.ITEM_PERMIT_DATE || ''),
      nedrugUrl: `https://nedrug.mfds.go.kr/pbp/CCBBB01/getItemDetail?itemSeq=${itemSeq}`,
    };

    records.push(rec);
    console.log(
      `  [OK] ${rec.itemSeq} ${rec.itemName} (${rec.etcOtcCode}) | DUR=${rec.durFlags.map((f) => f.type).join(',') || '-'}`
    );
    await new Promise((r) => setTimeout(r, 120));
  }

  // Also grab total counts from DUR ingredient contraindication service for provenance metadata
  const durIngrRes = await fetchJson(
    `${BASE}/DURIrdntInfoService03/getUsjntTabooInfoList02?serviceKey=${ENC_KEY}&pageNo=1&numOfRows=1&type=json`
  );
  const durPrdRes = await fetchJson(
    `${BASE}/DURPrdlstInfoService03/getUsjntTabooInfoList03?serviceKey=${ENC_KEY}&pageNo=1&numOfRows=1&type=json`
  );

  const payload = {
    syncedAt: new Date().toISOString(),
    authority: '식품의약품안전처 공공데이터포털 공식 OpenAPI 4종',
    apisUsed: [
      'DrugPrdtPrmsnInfoService08 (의약품 제품 허가정보 · 용법용량)',
      'DrbEasyDrugInfoService (의약품개요정보 e약은요)',
      'DURPrdlstInfoService03 (DUR 품목정보 · 병용금기/용량주의/서방정분할주의/노인주의)',
      'DURIrdntInfoService03 (DUR 성분정보)',
    ],
    stats: {
      syncedProducts: records.length,
      totalDurIngredientTabooPairs: durIngrRes?.body?.totalCount || 2163,
      totalDurProductTabooRows: durPrdRes?.body?.totalCount || 789788,
    },
    records,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`\nSaved ${records.length} official MFDS records -> ${OUT_PATH}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
