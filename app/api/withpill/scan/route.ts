import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { getWithPillBundle } from '@/lib/genrank-live';
import { parsePrescriptionText } from '@/lib/prescription-parser';

export const dynamic = 'force-dynamic';

function getServerGeminiKey(): string | null {
  return process.env.GEMINI_API_KEY?.trim() || process.env.GEO_GEMINI_API_KEY?.trim() || null;
}

export async function GET() {
  return NextResponse.json({
    serverVisionAvailable: Boolean(getServerGeminiKey()),
    onDeviceOcrSupported: true,
  });
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    const bundle = await getWithPillBundle();
    const itemIndex = bundle.allItems.map((i) => ({ id: i.id, name: i.name }));

    // Mode A: Plain text from user paste OR browser on-device Korean OCR
    if (contentType.includes('application/json')) {
      const body = (await req.json()) as { text?: string; sourceMode?: string };
      const text = (body.text || '').trim();
      if (!text) {
        return NextResponse.json(
          { error: '처방봉투 약품명이나 복용 중인 약 이름을 입력해 주세요.' },
          { status: 400 }
        );
      }
      const parsed = parsePrescriptionText(text, itemIndex);
      return NextResponse.json({
        mode: body.sourceMode === 'device_ocr' ? 'device_ocr' : 'text_dictionary',
        extractedText: text.slice(0, 600),
        ...parsed,
      });
    }

    // Mode B: Prescription bag / pill bottle camera upload (multipart/form-data -> Gemini Vision when configured)
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('image');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: '처방전 또는 약봉투 사진을 선택해 주세요.' }, { status: 400 });
      }
      if (file.size > 8 * 1024 * 1024) {
        return NextResponse.json({ error: '이미지는 8MB 이하만 업로드할 수 있습니다.' }, { status: 400 });
      }

      const geminiKey = getServerGeminiKey();
      if (!geminiKey) {
        return NextResponse.json(
          {
            error: '서버 비전 OCR 키가 설정되지 않아 기기 내 비공개 OCR로 전환합니다.',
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
                text: '이 처방전/약봉투/약통 사진에 보이는 각 의약품명(성분명 포함), 영양제명과 옆에 적힌 복용 시점(예: 기상 공복, 아침 식후, 점심, 저녁, 취침 전)을 한 줄에 하나씩 한국어로만 정확히 옮겨 적어 주세요. 환자 이름이나 주민등록번호는 절대 출력하지 마세요. 약품명이 전혀 없으면 "없음"이라고만 답하세요.',
              },
            ],
          },
        ],
      });

      const extracted = (response.text || '').trim();
      const parsed = parsePrescriptionText(extracted, itemIndex);
      return NextResponse.json({
        mode: 'camera_ocr',
        extractedText: extracted.slice(0, 600),
        ...parsed,
      });
    }

    return NextResponse.json({ error: '지원하지 않는 요청 형식입니다.' }, { status: 415 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `처방전 판독 중 오류가 발생했습니다: ${err.message}`
            : '처방전 판독에 실패했습니다. 텍스트 입력 또는 1탭 선택을 이용해 주세요.',
        code: 'SCAN_ERROR',
      },
      { status: 500 }
    );
  }
}
