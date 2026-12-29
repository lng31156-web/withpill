import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { PRESCRIPTION_MEDS } from '@/lib/dur-rules';
import { getWithPillBundle } from '@/lib/genrank-live';

export const dynamic = 'force-dynamic';

const RX_KEYWORDS: Array<{ medId: string; pattern: RegExp }> = [
  { medId: 'rx-bp-ccb', pattern: /암로디핀|노바스크|아모잘탄|혈압약|고혈압|니페디핀|amlodipine/i },
  { medId: 'rx-bp-arb', pattern: /발사르탄|로사르탄|카나브|텔미사르탄|올메사르탄|코자|디오반|valsartan|losartan/i },
  { medId: 'rx-warfarin', pattern: /와파린|엘리퀴스|자렐토|프라닥사|릭시아나|항응고제|혈전|warfarin|apixaban/i },
  { medId: 'rx-aspirin', pattern: /아스피린|플라빅스|클로피도그렐|항혈소판|aspirin/i },
  { medId: 'rx-metformin', pattern: /메트포르민|글루코파지|다이아벡스|자누메트|당뇨약|당뇨|metformin/i },
  { medId: 'rx-statin', pattern: /아토르바스타틴|로수바스타틴|리피토|크레스토|고지혈증|스타틴|statin/i },
  { medId: 'rx-thyroid', pattern: /씬지로이드|레보티록신|갑상선|levothyroxine|synthyroid/i },
  { medId: 'rx-antibiotic-fq', pattern: /시프로플록사신|레보플록사신|독시사이클린|미노사이클린|퀴놀론|테트라사이클린/i },
  { medId: 'rx-antibiotic-gen', pattern: /아목시실린|오구멘틴|세파클러|항생제|클라리스로마이신|아지스로마이신/i },
  { medId: 'rx-ppi', pattern: /오메프라졸|에소메프라졸|넥시움|케이캡|펙수클루|라베프라졸|위장약|식도염/i },
  { medId: 'rx-osteoporosis', pattern: /알렌드로네이트|포사맥스|본비바|골다공증|비스포스포네이트/i },
  { medId: 'rx-sleep', pattern: /졸피뎀|스틸녹스|알프라졸람|자낙스|수면제|항불안|트리아졸람/i },
  { medId: 'rx-iron', pattern: /훼로바유|볼그레|훼마틴|철분제|빈혈약|철분/i },
  { medId: 'rx-allergy', pattern: /씨잘|세티리진|펙소페나딘|몬테루카스트|알레르기약|비염약/i },
];

function matchTextToCabinet(text: string, itemNames: Array<{ id: string; name: string }>) {
  const detectedMedIds: string[] = [];
  for (const row of RX_KEYWORDS) {
    if (row.pattern.test(text) && !detectedMedIds.includes(row.medId)) {
      detectedMedIds.push(row.medId);
    }
  }

  const lower = text.toLowerCase();
  const detectedItemIds: string[] = [];
  const itemMatchers: Array<{ pattern: RegExp; keyHint: string }> = [
    { pattern: /타이레놀|아세트아미노펜/i, keyHint: '타이레놀' },
    { pattern: /판피린/i, keyHint: '판피린큐' },
    { pattern: /판콜/i, keyHint: '판콜' },
    { pattern: /부루펜|이부프로펜|탁센|나프록센|이지엔/i, keyHint: '부루펜' },
    { pattern: /지르텍/i, keyHint: '지르텍' },
    { pattern: /정관장|홍삼/i, keyHint: '정관장' },
    { pattern: /센트룸|종합비타민|멀티비타민/i, keyHint: '센트룸' },
    { pattern: /오메가3|오메가 3|알티지/i, keyHint: '오메가3' },
    { pattern: /락토핏|유산균/i, keyHint: '락토핏' },
    { pattern: /크레아틴/i, keyHint: '크레아틴' },
    { pattern: /상쾌환|숙취/i, keyHint: '상쾌환' },
    { pattern: /몬스터|레드불|핫식스|에너지드링크/i, keyHint: '몬스터' },
    { pattern: /스타벅스|아메리카노|커피/i, keyHint: '스타벅스' },
    { pattern: /오설록|녹차|홍차/i, keyHint: 'Osulloc' },
    { pattern: /우유|요거트/i, keyHint: '서울우유' },
    { pattern: /맥주|소주|와인|음주|술/i, keyHint: '아사히' },
  ];

  for (const m of itemMatchers) {
    if (!m.pattern.test(text)) continue;
    const found = itemNames.find((it) => it.name.toLowerCase().includes(m.keyHint.toLowerCase()));
    if (found && !detectedItemIds.includes(found.id)) {
      detectedItemIds.push(found.id);
    }
  }

  // Also direct brand substring match
  for (const it of itemNames) {
    const clean = it.name.split(' (')[0].trim().toLowerCase();
    if (clean.length >= 2 && lower.includes(clean) && !detectedItemIds.includes(it.id)) {
      detectedItemIds.push(it.id);
    }
  }

  return {
    detectedMedIds: detectedMedIds.slice(0, 6),
    detectedItemIds: detectedItemIds.slice(0, 6),
  };
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    const bundle = await getWithPillBundle();
    const itemIndex = bundle.allItems.map((i) => ({ id: i.id, name: i.name }));

    // Mode A: Plain text paste from prescription envelope / pharmacy app
    if (contentType.includes('application/json')) {
      const body = (await req.json()) as { text?: string };
      const text = (body.text || '').trim();
      if (!text) {
        return NextResponse.json(
          { error: '처방봉투 약품명이나 복용 중인 약 이름을 입력해 주세요.' },
          { status: 400 }
        );
      }
      const matched = matchTextToCabinet(text, itemIndex);
      return NextResponse.json({
        mode: 'text_dictionary',
        extractedText: text.slice(0, 400),
        ...matched,
        matchedMedNames: matched.detectedMedIds
          .map((id) => PRESCRIPTION_MEDS.find((m) => m.id === id)?.name)
          .filter(Boolean),
      });
    }

    // Mode B: Prescription bag / pill bottle camera upload (multipart/form-data)
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('image');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: '약봉투 또는 약통 사진을 선택해 주세요.' }, { status: 400 });
      }
      if (file.size > 6 * 1024 * 1024) {
        return NextResponse.json({ error: '이미지는 6MB 이하만 업로드할 수 있습니다.' }, { status: 400 });
      }

      const geminiKey =
        process.env.GEMINI_API_KEY?.trim() || process.env.GEO_GEMINI_API_KEY?.trim();

      if (!geminiKey) {
        return NextResponse.json(
          {
            error:
              '사진 자동 판독용 OCR 키가 서버에 연결되지 않았습니다. 아래 텍스트 입력창에 약봉투의 약품명을 붙여넣거나 1탭 처방약 버튼으로 즉시 점검할 수 있습니다.',
            code: 'OCR_UNCONFIGURED',
          },
          { status: 503 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const base64 = buffer.toString('base64');
      const mimeType = file.type || 'image/jpeg';

      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  data: base64,
                  mimeType,
                },
              },
              {
                text: '이 약봉투/처방전/약통 사진에 보이는 의약품명, 성분명, 영양제명, 음료명을 쉼표로 구분해 한국어 텍스트로만 간결히 나열해 주세요. 진단이나 설명 없이 인식된 이름만 출력하세요. 약품명이 전혀 없으면 "없음"이라고만 답하세요.',
              },
            ],
          },
        ],
      });

      const extracted = (response.text || '').trim();
      const matched = matchTextToCabinet(extracted, itemIndex);
      return NextResponse.json({
        mode: 'camera_ocr',
        extractedText: extracted.slice(0, 400),
        ...matched,
        matchedMedNames: matched.detectedMedIds
          .map((id) => PRESCRIPTION_MEDS.find((m) => m.id === id)?.name)
          .filter(Boolean),
      });
    }

    return NextResponse.json({ error: '지원하지 않는 요청 형식입니다.' }, { status: 415 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `약봉투 판독 중 오류가 발생했습니다: ${err.message}`
            : '약봉투 판독에 실패했습니다. 텍스트 입력 또는 1탭 선택을 이용해 주세요.',
        code: 'SCAN_ERROR',
      },
      { status: 500 }
    );
  }
}
