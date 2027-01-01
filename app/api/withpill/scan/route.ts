import { NextRequest, NextResponse } from 'next/server';
import { getWithPillBundle } from '@/lib/genrank-live';
import { parsePrescriptionText } from '@/lib/prescription-parser';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    serverVisionAvailable: false,
    onDeviceOcrSupported: true,
  });
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';

    // Mode A: Plain text from user paste OR browser on-device Korean OCR
    if (contentType.includes('application/json')) {
      const bundle = await getWithPillBundle();
      const itemIndex = bundle.allItems.map((i) => ({ id: i.id, name: i.name }));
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

    // Mode B: Prescription images are strictly processed on-device (never uploaded to server)
    if (contentType.includes('multipart/form-data')) {
      return NextResponse.json(
        {
          error:
            '개인정보 보호 원칙에 따라 처방전·약봉투 이미지는 서버로 전송받지 않으며 기기 내 비공개 OCR로만 판독합니다.',
          code: 'ON_DEVICE_ONLY',
        },
        { status: 403 }
      );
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
