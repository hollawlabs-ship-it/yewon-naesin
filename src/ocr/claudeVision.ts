/**
 * Claude Vision 프로바이더 — 손글씨 + 형광펜 강조를 한 번에 처리한다.
 *
 * 야간 배치에서만 부른다 (CLAUDE.md 기술 스택 표). 화면에서 기다리게 하지 않는다.
 * API 키는 expo-secure-store에만 둔다. 1인 전용 앱이라 앱에서 직접 부르지만,
 * 배포할 일이 생기면 이 호출은 서버로 옮겨야 한다.
 */
import Anthropic from '@anthropic-ai/sdk';
import * as FileSystem from 'expo-file-system';
import { registerProvider, type OcrProvider, type RecognizeResult, type EmphasisRegion } from './index';
import { getApiKey } from '../secure';

const MODEL = 'claude-opus-5';

/** 인식 결과 스키마. 구조화 출력으로 강제해서 파싱 실패를 없앤다. */
const RECOGNIZE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    text: { type: 'string', description: '페이지 전체를 읽은 텍스트. 원문 그대로, 줄바꿈 유지.' },
    confidence: { type: 'number', description: '0~1. 글씨가 흐리거나 잘렸으면 낮게.' },
    emphasisRegions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          x: { type: 'number' },
          y: { type: 'number' },
          w: { type: 'number' },
          h: { type: 'number' },
          kind: { type: 'string', enum: ['highlight', 'star', 'underline'] },
          text: { type: 'string' },
        },
        required: ['x', 'y', 'w', 'h', 'kind', 'text'],
      },
    },
    conceptCandidates: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          text: { type: 'string', description: '개념 1개 단위의 완결된 진술' },
          terms: { type: 'array', items: { type: 'string' }, description: '이 문장의 핵심 용어' },
          emphasized: { type: 'boolean', description: '형광펜·별표·시험 메모가 걸려 있는가' },
        },
        required: ['text', 'terms', 'emphasized'],
      },
    },
    uncertainSpans: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          start: { type: 'integer' },
          end: { type: 'integer' },
          note: { type: 'string' },
        },
        required: ['start', 'end', 'note'],
      },
    },
  },
  required: ['text', 'confidence', 'emphasisRegions', 'conceptCandidates', 'uncertainSpans'],
} as const;

const SYSTEM = `중학교 1학년 유인물·필기 사진을 읽어 학습용 개념 카드의 재료를 만든다.

지켜야 할 것:
- 원문을 고쳐 쓰지 않는다. 맞춤법이 틀렸어도 그대로 옮긴다. 요약도 하지 않는다.
- 형광펜, 별표, 밑줄, "시험 나온다" 같은 메모는 절대 무시하지 않는다. 이 표시가 어디에 걸렸는지가 이 작업의 절반이다.
- conceptCandidates는 개념 하나가 완결되는 단위로 끊는다. "~이다"로 끝나는 문장 하나가 보통 한 장이다. 문단 전체를 한 덩어리로 넘기지 않는다.
- terms에는 그 문장이 가르치려는 용어만 넣는다. "경우", "때문", "사용" 같은 일반 명사는 넣지 않는다.
- 글씨가 뭉개졌거나 잘렸으면 추측해서 채우지 말고 uncertainSpans에 표시하고 confidence를 낮춘다. 잘못 읽은 개념이 문제로 나가면 아이가 틀린 걸 외운다.
- 좌표는 이미지 왼쪽 위를 (0,0)으로 하는 0~1 비율로 쓴다.`;

let client: Anthropic | null = null;

async function getClient(): Promise<Anthropic | null> {
  const key = await getApiKey();
  if (!key) return null;
  if (!client || client.apiKey !== key) {
    client = new Anthropic({ apiKey: key });
  }
  return client;
}

const MEDIA_TYPE: Record<string, 'image/jpeg' | 'image/png' | 'image/webp'> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function mediaTypeOf(uri: string) {
  const ext = uri.split('.').pop()?.toLowerCase() ?? 'jpg';
  return MEDIA_TYPE[ext] ?? 'image/jpeg';
}

export class RecognizeRefused extends Error {
  constructor(public category: string | null) {
    super('이미지 인식이 거절되었습니다' + (category ? ' (' + category + ')' : ''));
  }
}

export const claudeVisionProvider: OcrProvider = {
  id: 'claude_vision',
  label: 'Claude Vision (필기·형광펜)',
  needsNetwork: true,
  isAvailable: async () => !!(await getApiKey()),

  recognize: async (input): Promise<RecognizeResult> => {
    const anthropic = await getClient();
    if (!anthropic) throw new Error('API 키가 설정되지 않았습니다');

    const data = await FileSystem.readAsStringAsync(input.localUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      thinking: { type: 'adaptive' },
      output_config: { format: { type: 'json_schema', schema: RECOGNIZE_SCHEMA } },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaTypeOf(input.localUri), data } },
            {
              type: 'text',
              text:
                '과목: ' +
                input.subject +
                ' / 자료: ' +
                input.sourceType +
                '\n이 페이지를 읽고 개념 카드 재료를 만들어 줘.',
            },
          ],
        },
      ],
    });

    // 거절은 조용히 넘기지 않는다. 안 됐는데 된 줄 아는 상황이 제일 나쁘다.
    if (response.stop_reason === 'refusal') {
      throw new RecognizeRefused(response.stop_details?.category ?? null);
    }

    const parsed = parseJsonBlock(response.content);
    if (!parsed) throw new Error('인식 결과를 읽지 못했습니다');

    return {
      text: parsed.text,
      confidence: clamp01(parsed.confidence),
      emphasisRegions: (parsed.emphasisRegions ?? []) as EmphasisRegion[],
      conceptCandidates: parsed.conceptCandidates ?? [],
      uncertainSpans: parsed.uncertainSpans ?? [],
      provider: 'claude_vision',
    };
  },
};

interface ParsedRecognize {
  text: string;
  confidence: number;
  emphasisRegions?: EmphasisRegion[];
  conceptCandidates?: Array<{ text: string; terms: string[]; emphasized: boolean }>;
  uncertainSpans?: Array<{ start: number; end: number; note: string }>;
}

function parseJsonBlock(content: Array<{ type: string; text?: string }>): ParsedRecognize | null {
  for (const block of content) {
    if (block.type !== 'text' || !block.text) continue;
    try {
      return JSON.parse(block.text) as ParsedRecognize;
    } catch {
      // 다음 블록 시도
    }
  }
  return null;
}

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

registerProvider(claudeVisionProvider);
