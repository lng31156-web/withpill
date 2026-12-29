import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { getWithPillBundle } from '@/lib/genrank-live';
import { readSessionGenRankKey } from '@/lib/session-key';
import { analyzeSymptomWithGenRank } from '@/lib/symptom-advisor';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { symptom?: string; medIds?: string[] };
    const symptom = (body.symptom || '').trim();
    const medIds = Array.isArray(body.medIds)
      ? body.medIds.filter((x): x is string => typeof x === 'string')
      : [];

    if (symptom.length < 2) {
      return NextResponse.json(
        { error: '현재 증상이나 복용 고민을 2자 이상 입력해 주세요. (예: 혈압약 먹는데 코가 막히고 두통이 심해요)' },
        { status: 400 }
      );
    }
    if (symptom.length > 400) {
      return NextResponse.json(
        { error: '증상 설명은 400자 이내로 입력해 주세요.' },
        { status: 400 }
      );
    }

    const callerKey = await readSessionGenRankKey();
    const bundle = await getWithPillBundle({ callerKey });
    const result = analyzeSymptomWithGenRank(symptom, medIds, bundle);

    // Optional grounded Gemini synthesis (strictly constrained to computed GenRank + DUR facts)
    const geminiKey =
      process.env.GEMINI_API_KEY?.trim() || process.env.GEO_GEMINI_API_KEY?.trim();

    if (geminiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey: geminiKey });
        const factSheet = {
          symptom: result.symptomText,
          detectedMeds: result.detectedMedNames,
          hasAlcoholContext: result.hasAlcoholContext,
          genRankQuestions: result.matchedQuestions.map((q) => ({
            question: q.text,
            silenceRatePct: q.silenceRatePct,
          })),
          rejectedByDur: result.rejectList.map((r) => ({
            brand: r.item.name,
            rank: r.item.rank,
            reason: r.conflictReasons[0]?.headline,
          })),
          cautionOrSpacing: result.cautionList.map((c) => ({
            brand: c.item.name,
            rank: c.item.rank,
            gapHours: c.conflictReasons[0]?.minGapHours,
            reason: c.conflictReasons[0]?.headline,
          })),
          saferCandidates: result.safeList.map((s) => ({
            brand: s.item.name,
            rank: s.item.rank,
            ingredients: s.item.ingredientSummary,
          })),
        };

        const prompt = [
          '당신은 동네 약국 카운터에서 환자의 약봉투를 함께 봐 주는 차분하고 정확한 복약 안내자입니다.',
          '아래 제공된 [실측 GenRank + 식약처 DUR 교차 판독 JSON]에 없는 약품명이나 수치를 절대 지어내지 마세요.',
          '진단을 내리지 말고, 2~3문장(180~260자) 한국어로 다음만 명확히 요약하세요:',
          '1) AI 추천 중 지금 상황에서 피해야 할 제품(있다면)과 핵심 이유',
          '2) 약국에서 우선 물어볼 만한 상대적 안전 후보 또는 시간 간격 원칙',
          '3) 약사에게 꼭 말해야 할 한 가지',
          '',
          JSON.stringify(factSheet),
        ].join('\n');

        const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 4500));
        const genPromise = ai.models
          .generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
          })
          .then((r) => r.text?.trim() || null)
          .catch(() => null);

        const aiText = await Promise.race([genPromise, timeoutPromise]);
        if (aiText && aiText.length >= 40 && aiText.length <= 500) {
          result.pharmacistSummary = aiText.replace(/\*\*/g, '').trim();
          result.summaryMode = 'gemini_enriched';
        }
      } catch {
        // Keep deterministic clinical engine summary cleanly
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `증상 판독 처리 중 오류가 발생했습니다: ${err.message}`
            : '증상 판독 처리에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      },
      { status: 500 }
    );
  }
}
