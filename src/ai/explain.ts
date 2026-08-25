/**
 * AI 정답 해설 — 아이가 **실제로 적은 답**에 맞춘 설명 (SPEC 5 연장)
 *
 * 미리 써 둔 `solutionSteps` 는 "왜 답이 답인지"만 말한다. 그건 답지에 이미 있다.
 * 아이가 알고 싶은 건 "왜 **내가 쓴 게** 아닌지"고, 그건 아이가 무엇을 썼는지
 * 봐야만 답할 수 있다. 그래서 이 모듈은 채점 결과·오답 원인·근거 개념을 함께 넘긴다.
 *
 * 지켜야 할 것:
 *
 * 1) **막지 않는다** (규칙 5, 6). 세션은 오프라인에서도 끝까지 돌아야 한다.
 *    키가 없거나 네트워크가 죽었으면 `null` 을 돌려주고, 화면은 기존 해설로 간다.
 *    해설을 기다리느라 다음 문항으로 못 넘어가는 일은 없어야 한다.
 *
 * 2) **지어내지 않는다** (규칙 4의 정신). 근거로 넘긴 개념 문장 밖의 사실을
 *    새로 만들지 않는다. 모르면 모른다고 하게 한다. 근거 없는 해설은
 *    근거 없는 선택지와 똑같이 아이가 틀린 걸 외우게 만든다.
 *
 * 3) **아이에게 말한다.** 중1이 읽는 글이다. 채점자 말투로 쓰지 않는다.
 */
import Anthropic from '@anthropic-ai/sdk';
import { getApiKey } from '../secure';
import type { ErrorCause, Item, SubjectKey } from '../types';
import { SUBJECT_KO, CAUSE_KO } from '../labels';

const MODEL = 'claude-opus-5';

/** 해설 하나 만드는 데 이보다 오래 걸리면 포기한다. 아이를 기다리게 하지 않는다. */
const TIMEOUT_MS = 20_000;

export interface ExplainInput {
  item: Item;
  /** 아이가 실제로 쓴 것. 4지선다면 고른 선택지의 텍스트 */
  given: string;
  correct: boolean;
  /** 오답 원인 5분류 (SPEC 5). 신뢰도가 낮으면 넘기지 않는다 */
  cause?: ErrorCause | null;
  /**
   * 근거로 쓸 개념 문장들. **이 밖의 사실을 쓰지 못하게 한다.**
   * 보통 그 문항의 단원 개념카드를 넘긴다.
   */
  groundedIn: string[];
}

export interface Explanation {
  /** 아이가 쓴 답이 왜 그렇게 나왔는지 — 한두 문장 */
  why: string;
  /** 어디서 갈렸는지. 정답과 아이 답이 나뉘는 지점 하나 */
  gap: string;
  /** 더 볼 것. 근거 문장에서만 고른다 */
  related: Array<{ term: string; sentence: string }>;
  /** 다음에 이 유형을 만나면 무엇을 먼저 볼지 — 한 문장 */
  nextStep: string;
  /**
   * 근거가 모자라 확실히 말할 수 없을 때 true.
   * 이때 화면은 해설을 참고 의견으로 표시하고 단정하지 않는다.
   */
  uncertain: boolean;
}

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    why: { type: 'string', description: '아이가 쓴 답이 왜 나왔는지. 중1에게 말하듯 한두 문장.' },
    gap: { type: 'string', description: '정답과 아이 답이 갈리는 지점 하나. 한 문장.' },
    related: {
      type: 'array',
      maxItems: 3,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          term: { type: 'string' },
          sentence: { type: 'string', description: '근거 문장 중 하나를 그대로' },
        },
        required: ['term', 'sentence'],
      },
    },
    nextStep: { type: 'string', description: '다음에 같은 유형을 만나면 무엇을 먼저 볼지. 한 문장.' },
    uncertain: { type: 'boolean', description: '근거가 모자라 확실히 말할 수 없으면 true' },
  },
  required: ['why', 'gap', 'related', 'nextStep', 'uncertain'],
} as const;

const SYSTEM = `중학교 1학년 아이가 방금 푼 문제의 해설을 쓴다.

이 해설이 답해야 하는 것은 "정답이 무엇인가"가 아니다. 그건 아이가 이미 봤다.
**"내가 쓴 게 왜 아닌가"**에 답한다.

지켜야 할 것:
- 아이에게 말한다. 중1이 읽는 글이다. "~하시오", "옳지 않다" 같은 채점자 말투를 쓰지 않는다.
- 아이가 쓴 답을 비웃거나 나무라지 않는다. 그 답이 나온 이유가 대개 있다. 그 이유를 짚는다.
- **근거로 준 개념 문장 밖의 사실을 새로 만들지 않는다.** 준 문장으로 설명이 안 되면
  uncertain 을 true 로 하고, 아는 만큼만 쓴다. 그럴듯하게 지어내면 아이가 틀린 걸 외운다.
- related 의 sentence 는 근거 문장 중 하나를 **그대로** 옮긴다. 요약하거나 고쳐 쓰지 않는다.
- 정답을 맞힌 경우에도 쓴다. 이때 why 는 "왜 이게 맞는지"를, gap 은 "헷갈리기 쉬운 지점"을 짚는다.
- 짧게 쓴다. 길면 안 읽는다.`;

let client: Anthropic | null = null;

async function getClient(): Promise<Anthropic | null> {
  const key = await getApiKey();
  if (!key) return null;
  if (!client || client.apiKey !== key) client = new Anthropic({ apiKey: key });
  return client;
}

/** 키가 있는가. 화면이 "해설 더 보기"를 띄울지 정할 때 쓴다. */
export async function aiExplainAvailable(): Promise<boolean> {
  return !!(await getApiKey());
}

/**
 * 해설을 만든다. **실패는 예외가 아니라 `null` 이다.**
 *
 * 이 함수가 던지면 채점 화면이 멈춘다. 해설은 있으면 좋은 것이지 세션의 필수 부품이 아니다.
 * 그래서 어떤 이유로든 안 되면 조용히 null 을 돌려주고, 화면은 기존 해설로 간다.
 */
export async function explain(input: ExplainInput): Promise<Explanation | null> {
  if (input.groundedIn.length === 0) return null; // 근거가 없으면 만들지 않는다 (규칙 4)

  const anthropic = await getClient();
  if (!anthropic) return null;

  try {
    const response = await anthropic.beta.messages.create(
      {
        model: MODEL,
        max_tokens: 2000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: SYSTEM,
        thinking: { type: 'adaptive' },
        output_config: { format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: buildPrompt(input) }],
      },
      { timeout: TIMEOUT_MS },
    );

    // 거절은 조용히 넘기지 않는다 — 다만 세션은 계속 돌아야 하므로 null 로 내려간다
    if (response.stop_reason === 'refusal') return null;

    const parsed = parseJson(response.content);
    if (!parsed) return null;

    return {
      why: parsed.why,
      gap: parsed.gap,
      // 근거 문장에 없는 것을 지어냈으면 버린다. 검사하지 않으면 지침은 지침일 뿐이다.
      related: (parsed.related ?? []).filter((r) => input.groundedIn.includes(r.sentence)),
      nextStep: parsed.nextStep,
      uncertain: parsed.uncertain === true,
    };
  } catch {
    // 네트워크·타임아웃·스키마 위반 전부 여기로 온다. 세션을 막지 않는다.
    return null;
  }
}

export function buildPrompt(input: ExplainInput): string {
  const { item, given, correct, cause } = input;
  const lines: string[] = [];

  lines.push('과목: ' + SUBJECT_KO[item.subject as SubjectKey]);
  if (item.unitPath.length) lines.push('단원: ' + item.unitPath.join(' > '));
  lines.push('');
  lines.push('문제: ' + item.stem);

  if (item.choices?.length) {
    lines.push('선택지:');
    for (const c of item.choices) {
      const mark = c.id === item.answer ? ' ← 정답' : '';
      lines.push('  - ' + c.text + mark);
    }
  } else {
    lines.push('정답: ' + item.answer);
  }

  lines.push('');
  lines.push('아이가 쓴 답: ' + (given || '(비워 둠)'));
  lines.push('채점: ' + (correct ? '맞음' : '틀림'));
  if (cause) lines.push('오답 원인 분류: ' + CAUSE_KO[cause]);

  if (item.solutionSteps.length) {
    lines.push('');
    lines.push('미리 써 둔 풀이(참고용, 그대로 옮기지 말 것):');
    for (const s of item.solutionSteps) lines.push('  ' + s);
  }

  lines.push('');
  lines.push('근거 개념 문장 — **이 밖의 사실을 쓰지 말 것**:');
  for (const g of input.groundedIn) lines.push('  - ' + g);

  return lines.join('\n');
}

interface ParsedExplanation {
  why: string;
  gap: string;
  related?: Array<{ term: string; sentence: string }>;
  nextStep: string;
  uncertain?: boolean;
}

function parseJson(content: unknown): ParsedExplanation | null {
  if (!Array.isArray(content)) return null;
  for (const block of content) {
    const b = block as { type?: string; text?: string; json?: unknown };
    if (b.type === 'json' && b.json) return b.json as ParsedExplanation;
    if (b.type === 'text' && b.text) {
      try {
        return JSON.parse(b.text) as ParsedExplanation;
      } catch {
        /* 다음 블록을 본다 */
      }
    }
  }
  return null;
}
