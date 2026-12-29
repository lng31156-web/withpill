import { NextRequest, NextResponse } from 'next/server';
import { findMfdsRecordByQuery } from '@/lib/mfds-dosage';
import type { MfdsDosageRecord, MfdsDurFlag } from '@/lib/mfds-types';

export const dynamic = 'force-dynamic';

const BASE = 'https://apis.data.go.kr/1471000';
const LIVE_CACHE = new Map<string, { ts: number; record: MfdsDosageRecord | null }>();
const TTL_MS = 1000 * 60 * 60; // 1 hour

function getEncodedMfdsKey(): string | null {
  const raw = (process.env.DATA_GO_KR_API_KEY || '').trim();
  if (!raw) return null;
  return raw.includes('%') ? raw : encodeURIComponent(raw);
}

function cleanMfdsXml(xml?: string | null): string {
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

function summarizeDosage(fullUd: string, easyUse?: string | null): string {
  const src = (easyUse || fullUd || '').trim();
  if (!src) return '';
  const cleaned = src.replace(/^<성인>\s*/i, '성인: ').replace(/^1\.\s*/, '');
  if (cleaned.length <= 230) return cleaned;
  const cut = cleaned.slice(0, 230);
  const periodIdx = Math.max(cut.lastIndexOf('다.'), cut.lastIndexOf('니다.'));
  if (periodIdx > 80) {
    return cut.slice(0, periodIdx + (cut[periodIdx] === '다' ? 2 : 3)).trim();
  }
  return `${cut.trim()}…`;
}

async function fetchJsonSafe(url: string) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const txt = await res.text();
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

async function queryLiveMfdsDrug(query: string, encKey: string): Promise<MfdsDosageRecord | null> {
  const key = query.trim().toLowerCase();
  const cached = LIVE_CACHE.get(key);
  if (cached && Date.now() - cached.ts < TTL_MS) return cached.record;

  const dtlUrl = `${BASE}/DrugPrdtPrmsnInfoService08/getDrugPrdtPrmsnDtlInq08?serviceKey=${encKey}&pageNo=1&numOfRows=5&type=json&item_name=${encodeURIComponent(query)}`;
  const dtlJson = await fetchJsonSafe(dtlUrl);
  const items = dtlJson?.body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    LIVE_CACHE.set(key, { ts: Date.now(), record: null });
    return null;
  }

  const active = items.filter((it: Record<string, unknown>) => !it.CANCEL_NAME || it.CANCEL_NAME === '정상');
  const detail = (active[0] || items[0]) as Record<string, unknown>;
  const itemSeq = String(detail.ITEM_SEQ || '');

  const [easyJson, capJson, splitJson, oldJson] = await Promise.all([
    fetchJsonSafe(
      `${BASE}/DrbEasyDrugInfoService/getDrbEasyDrugList?serviceKey=${encKey}&pageNo=1&numOfRows=1&type=json&itemSeq=${encodeURIComponent(itemSeq)}`
    ),
    fetchJsonSafe(
      `${BASE}/DURPrdlstInfoService03/getCpctyAtentInfoList03?serviceKey=${encKey}&pageNo=1&numOfRows=1&type=json&itemSeq=${encodeURIComponent(itemSeq)}`
    ),
    fetchJsonSafe(
      `${BASE}/DURPrdlstInfoService03/getSeobangjeongPartitnAtentInfoList03?serviceKey=${encKey}&pageNo=1&numOfRows=1&type=json&itemSeq=${encodeURIComponent(itemSeq)}`
    ),
    fetchJsonSafe(
      `${BASE}/DURPrdlstInfoService03/getOdsnAtentInfoList03?serviceKey=${encKey}&pageNo=1&numOfRows=1&type=json&itemSeq=${encodeURIComponent(itemSeq)}`
    ),
  ]);

  const easy = easyJson?.body?.items?.[0];
  const durFlags: MfdsDurFlag[] = [];
  const capItem = capJson?.body?.items?.[0];
  if (capItem) {
    durFlags.push({
      type: '용량주의',
      detail: [capItem.PROHBT_CONTENT, capItem.REMARK].filter(Boolean).join(' · ') || '1일 최대 투여량 초과 주의',
    });
  }
  const splitItem = splitJson?.body?.items?.[0];
  if (splitItem) {
    durFlags.push({
      type: '서방정 분할주의',
      detail: `${splitItem.PROHBT_CONTENT || '분할·분쇄 불가'} (${splitItem.FORM_CODE_NAME || '서방성 제제'} — 통째로 삼킬 것)`,
    });
  }
  const oldItem = oldJson?.body?.items?.[0];
  if (oldItem) {
    durFlags.push({
      type: '노인주의',
      detail: String(oldItem.PROHBT_CONTENT || '고령자 복용 시 부작용 주의').slice(0, 120),
    });
  }

  const udText = cleanMfdsXml(String(detail.UD_DOC_DATA || ''));
  const eeText = cleanMfdsXml(String(detail.EE_DOC_DATA || ''));
  const easyUse = easy?.useMethodQesitm ? String(easy.useMethodQesitm).replace(/\s+/g, ' ').trim() : null;
  const easyIntrc = easy?.intrcQesitm ? String(easy.intrcQesitm).replace(/\s+/g, ' ').trim() : null;
  const easyWarn = easy?.atpnWarnQesitm ? String(easy.atpnWarnQesitm).replace(/\s+/g, ' ').trim() : null;

  const mainIngr = String(detail.MAIN_ITEM_INGR || '')
    .replace(/\[M\d+\]/g, '')
    .split('|')
    .slice(0, 3)
    .join(', ')
    .trim();

  const record: MfdsDosageRecord = {
    key: `live-${itemSeq}`,
    medId: null,
    otcHint: null,
    aliases: [query],
    itemSeq,
    itemName: String(detail.ITEM_NAME || '').trim(),
    entpName: String(detail.ENTP_NAME || '').trim(),
    etcOtcCode: String(detail.ETC_OTC_CODE || '').trim(),
    chart: String(detail.CHART || '').trim(),
    mainIngr,
    efficacySummary: eeText.slice(0, 180),
    officialDosageSummary: summarizeDosage(udText, easyUse),
    officialDosageRaw: udText.slice(0, 520),
    easyUseText: easyUse ? easyUse.slice(0, 320) : null,
    easyInteractionText: easyIntrc ? easyIntrc.slice(0, 280) : null,
    easyWarnText: easyWarn ? easyWarn.slice(0, 240) : null,
    durFlags,
    inferredHour: 8.5,
    inferredTimingLabel: '식약처 허가 용법 원문 참조',
    changeDate: String(detail.CHANGE_DATE || detail.ITEM_PERMIT_DATE || ''),
    nedrugUrl: `https://nedrug.mfds.go.kr/pbp/CCBBB01/getItemDetail?itemSeq=${itemSeq}`,
  };

  LIVE_CACHE.set(key, { ts: Date.now(), record });
  return record;
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (!q) {
    return NextResponse.json({ error: '조회할 의약품명을 입력해 주세요.' }, { status: 400 });
  }

  // 1) Fast exact/alias check in synced MFDS snapshot
  const local = findMfdsRecordByQuery(q);
  if (local) {
    return NextResponse.json({
      source: 'mfds_synced_snapshot',
      record: local,
    });
  }

  // 2) Live MFDS OpenAPI lookup across 40,000+ approved Korean medicines
  const encKey = getEncodedMfdsKey();
  if (!encKey) {
    return NextResponse.json(
      {
        source: 'mfds_synced_snapshot',
        record: null,
        notice: '내장된 다빈도 식약처 허가 DB에 없는 품목입니다. 의약품안전나라에서 품목명을 직접 확인해 주세요.',
      },
      { status: 200 }
    );
  }

  const liveRecord = await queryLiveMfdsDrug(q, encKey);
  return NextResponse.json({
    source: 'mfds_live_openapi',
    record: liveRecord,
  });
}
