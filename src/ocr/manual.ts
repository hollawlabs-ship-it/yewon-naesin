/**
 * 직접 입력 프로바이더 — v0.1의 기본값.
 *
 * 사진은 찍어서 로컬에 두고, 텍스트는 아이(또는 부모)가 친다.
 * 느려 보이지만 이 경로가 있어야 앱이 네트워크·API 키·비용에 묶이지 않는다.
 * 그리고 직접 친 텍스트는 신뢰도 1.0이라 검수 큐를 거치지 않는다.
 */
import { registerProvider, type OcrProvider, type RecognizeResult } from './index';
import { splitSentences, extractTerms } from '../ingest/text';

export const manualProvider: OcrProvider = {
  id: 'manual',
  label: '직접 입력',
  needsNetwork: false,
  isAvailable: async () => true,
  recognize: async (input): Promise<RecognizeResult> => {
    const text = (input.manualText ?? '').trim();

    // 형광펜 표기 규칙: 사용자가 == == 로 감싼 부분을 강조로 본다.
    // 사진에서 검출하는 대신, 칠 때 표시하게 한다. 규칙이 단순해야 계속 쓴다.
    const emphasized = new Set<string>();
    const cleaned = text.replace(/==(.+?)==/g, (_m, inner: string) => {
      emphasized.add(String(inner).trim());
      return String(inner);
    });

    const sentences = splitSentences(cleaned);

    return {
      text: cleaned,
      confidence: 1,
      emphasisRegions: [],
      conceptCandidates: sentences.map((s) => ({
        text: s,
        terms: extractTerms(s),
        emphasized: [...emphasized].some((e) => s.includes(e)),
      })),
      provider: 'manual',
    };
  },
};

registerProvider(manualProvider);
