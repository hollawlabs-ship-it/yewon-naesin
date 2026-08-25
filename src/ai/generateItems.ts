/**
 * 응용·심화 문항 생성 (SPEC 8의 `[문항 생성 대기열]`)
 *
 * 캡처 파이프라인이 기계적으로 만들 수 있는 건 괄호넣기(기초)까지다.
 * 4지선다도 참 진술 4개가 모여야 하나 나올까 말까다 — 실측으로 8문장에서 1개였다.
 * **심화는 아예 만들어지지 않았다.** 규칙을 조합해 만들 수 있는 게 아니기 때문이다.
 *
 * 그래서 아이가 찍어 올린 유인물은 영원히 기초에만 머물렀다. 기초를 통과해
 * 응용·심화가 열려도 거기 있는 건 우리가 미리 써 둔 공통 문항뿐이었다.
 * "오늘 배운 걸 오늘 문제로" 라는 약속이 절반만 지켜지고 있었다.
 *
 * 지켜야 할 것:
 *
 * 1) **근거 없는 선택지를 만들지 않는다** (CLAUDE.md 규칙 4).
 *    참 진술은 개념 문장을 **그대로** 인용해야 하고, 인용이 원문과 한 글자라도
 *    다르면 그 문항을 버린다. 지침으로만 두지 않고 코드로 검사한다.
 *
 * 2) **수학은 통과시키지 않는다** (규칙 3). LLM이 만든 숫자는 믿지 않는다.
 *    계산이 답인 문항은 SymPy 관문을 지나야 하는데 여기서는 지날 수 없다.
 *    그래서 수학은 계산 없는 개념 문항만 남기고, 나머지는 만들지 않는다.
 *
 * 3) **실패는 예외가 아니라 빈 배열이다** (규칙 5, 6). 키가 없거나 네트워크가
 *    죽어도 캡처는 성공해야 한다. 기초 문항은 이미 만들어져 있다.
 */
import Anthropic from '@anthropic-ai/sdk';
import { getApiKey } from '../secure';
import type { ItemFormat, SubjectKey } from '../types';
import { SUBJECT_KO } from '../labels';
// 관문은 순수 모듈에 둔다 — 테스트가 react-native 를 끌고 오지 않게 (itemGate.ts 머리말)
import { clampTime, isGrounded, passesMathGate, toRule } from './itemGate';
import { registerItemGenerator } from './registry';
import type { GeneratedChoice, GeneratedItem } from './itemGate';

export { isGrounded, passesMathGate } from './itemGate';
export type { GeneratedChoice, GeneratedItem } from './itemGate';

const MODEL = 'claude-opus-5';

/** 한 캡처에 이보다 오래 매달리지 않는다. 아이가 화면을 보고 기다리는 중이다. */
const TIMEOUT_MS = 60_000;

export interface GenerateInput {
  subject: SubjectKey;
  /** 이 캡처에서 뽑은 개념 문장들. 문항의 근거가 된다 */
  concepts: string[];
  /** 형광펜·별표가 걸린 문장. 시험에 나올 확률이 높다 */
  emphasized?: string[];
  appliedCount?: number;
  advancedCount?: number;
}

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          difficulty: { type: 'string', enum: ['applied', 'advanced'] },
          format: { type: 'string', enum: ['mc_correct', 'mc_incorrect', 'short', 'step'] },
          stem: { type: 'string' },
          choices: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                text: { type: 'string' },
                fromConcept: { type: 'string', description: '참 진술이면 근거 개념 문장을 그대로. 오답이면 빈 문자열.' },
                rule: { type: 'string', description: '오답이면 훼손 규칙. 참이면 빈 문자열.' },
                explanation: { type: 'string', description: '이걸 고른 아이에게 보여줄 한 줄' },
              },
              required: ['text', 'fromConcept', 'rule', 'explanation'],
            },
          },
          answerIndex: { type: 'integer', description: 'mc_* 전용. 아니면 -1' },
          answer: { type: 'string', description: 'short/step 전용. 아니면 빈 문자열' },
          solutionSteps: { type: 'array', items: { type: 'string' } },
          targetTimeSec: { type: 'integer' },
          skillTags: { type: 'array', items: { type: 'string' } },
          truthBasis: { type: 'string', enum: ['computed', 'concept'] },
        },
        required: [
          'difficulty', 'format', 'stem', 'choices', 'answerIndex',
          'answer', 'solutionSteps', 'targetTimeSec', 'skillTags', 'truthBasis',
        ],
      },
    },
  },
  required: ['items'],
} as const;

const SYSTEM = `중학교 1학년이 오늘 배운 유인물에서 **응용·심화 문항**을 만든다.

기초(용어 빈칸)는 이미 기계가 만들어 두었다. 여기서는 그 위 단계를 만든다.
- 응용: 개념 둘을 연결하거나, 상황에 적용하거나, 비슷한 개념과 구별하게 한다.
- 심화: 조건을 바꿨을 때 어떻게 되는지, 왜 그런지를 묻는다. 외워서는 못 푼다.

**절대 규칙 — 근거 없는 선택지를 만들지 않는다.**
- 참인 선택지는 반드시 주어진 개념 문장 중 하나를 \`fromConcept\` 에 **글자 하나까지 그대로** 옮긴다.
  요약하거나 다듬으면 그 문항은 버려진다.
- 선택지 문장(text)은 그 근거를 바탕으로 새로 써도 된다. 근거만 정확하면 된다.
- 오답에는 \`rule\` 로 훼손 방식을 밝힌다. **아래 다섯 중 하나만 쓴다** — 다른 이름을 쓰면 버려진다.
  scope_error(전부↔일부) · causal_reversal(원인↔결과) · concept_confusion(비슷한 용어 바꿔치기)
  · numeric_distortion(수치 한 눈금) · partial_truth(절반만 참)
- 주어진 개념 문장 밖의 사실을 끌어오지 않는다. 유인물에 없는 내용은 시험에 안 나온다.

**explanation** 은 그 선택지를 고른 아이에게 하는 말이다. "왜 이게 답인지"가 아니라
"네가 고른 게 왜 아닌지"를 적는다. 나무라지 않는다.

**수학**: 계산해서 답이 나오는 문항은 만들지 마라. 우리는 그 답을 검증할 수 없어서
어차피 버린다. 정의·성질을 묻는 개념 문항만 만들고 truthBasis 를 concept 으로 둔다.

짧게 쓴다. 중1이 읽는 글이다.`;

let client: Anthropic | null = null;

async function getClient(): Promise<Anthropic | null> {
  const key = await getApiKey();
  if (!key) return null;
  if (!client || client.apiKey !== key) client = new Anthropic({ apiKey: key });
  return client;
}

export async function canGenerate(): Promise<boolean> {
  return !!(await getApiKey());
}

/**
 * 문항을 만든다. **실패는 빈 배열이다** — 캡처를 실패시키지 않는다.
 *
 * 돌려주는 것은 이미 검사를 통과한 문항뿐이다. 근거가 원문과 다르거나,
 * 수학인데 계산 문항이면 여기서 버린다.
 */
export async function generateItems(input: GenerateInput): Promise<GeneratedItem[]> {
  if (input.concepts.length < 3) return []; // 근거가 얕으면 억지로 만들지 않는다

  const anthropic = await getClient();
  if (!anthropic) return [];

  const applied = input.appliedCount ?? 4;
  const advanced = input.advancedCount ?? 2;

  try {
    const response = await anthropic.beta.messages.create(
      {
        model: MODEL,
        max_tokens: 8000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: SYSTEM,
        thinking: { type: 'adaptive' },
        output_config: { format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: buildPrompt(input, applied, advanced) }],
      },
      { timeout: TIMEOUT_MS },
    );

    if (response.stop_reason === 'refusal') return [];

    const parsed = parseJson(response.content);
    if (!parsed?.items) return [];

    return parsed.items
      .map(normalize)
      .filter((it): it is GeneratedItem => it !== null)
      .filter((it) => isGrounded(it, input.concepts))
      .filter((it) => passesMathGate(it, input.subject));
  } catch {
    // 네트워크·타임아웃·스키마 위반 전부 여기로 온다. 캡처는 이미 성공했다.
    return [];
  }
}

export function buildPrompt(input: GenerateInput, applied: number, advanced: number): string {
  const lines: string[] = [];
  lines.push('과목: ' + SUBJECT_KO[input.subject]);
  lines.push('만들 것: 응용 ' + applied + '문항, 심화 ' + advanced + '문항');
  lines.push('');
  lines.push('오늘 유인물에서 뽑은 개념 문장 — **이 밖의 사실을 쓰지 말 것**:');
  for (const c of input.concepts) lines.push('  - ' + c);

  if (input.emphasized?.length) {
    lines.push('');
    lines.push('형광펜·별표가 걸린 문장 (시험에 나올 확률이 높다. 여기서 더 많이 낼 것):');
    for (const e of input.emphasized) lines.push('  - ' + e);
  }
  return lines.join('\n');
}

/** 스키마가 빈 문자열로 채워 보낸 자리를 정리한다 */
function normalize(raw: RawItem): GeneratedItem | null {
  if (!raw?.stem?.trim()) return null;

  const choices = (raw.choices ?? [])
    .filter((c) => c.text?.trim())
    .map((c) => ({
      text: c.text.trim(),
      fromConcept: c.fromConcept?.trim() || undefined,
      rule: toRule(c.rule),
      explanation: c.explanation?.trim() || undefined,
    }));

  const isMc = raw.format === 'mc_correct' || raw.format === 'mc_incorrect';
  if (isMc && choices.length !== 4) return null;
  if (isMc && (raw.answerIndex == null || raw.answerIndex < 0 || raw.answerIndex >= choices.length)) return null;
  if (!isMc && !raw.answer?.trim()) return null;

  return {
    difficulty: raw.difficulty,
    format: raw.format,
    stem: raw.stem.trim(),
    choices: isMc ? choices : undefined,
    answerIndex: isMc ? raw.answerIndex : undefined,
    answer: isMc ? undefined : raw.answer?.trim(),
    solutionSteps: (raw.solutionSteps ?? []).map((s) => s.trim()).filter(Boolean),
    targetTimeSec: clampTime(raw.targetTimeSec, raw.difficulty),
    skillTags: (raw.skillTags ?? []).map((s) => s.trim()).filter(Boolean),
    truthBasis: raw.truthBasis === 'concept' ? 'concept' : 'computed',
  };
}

interface RawItem {
  difficulty: 'applied' | 'advanced';
  format: ItemFormat;
  stem: string;
  choices?: Array<{ text: string; fromConcept?: string; rule?: string; explanation?: string }>;
  answerIndex?: number;
  answer?: string;
  solutionSteps?: string[];
  targetTimeSec?: number;
  skillTags?: string[];
  truthBasis?: string;
}

function parseJson(content: unknown): { items?: RawItem[] } | null {
  if (!Array.isArray(content)) return null;
  for (const block of content) {
    const b = block as { type?: string; text?: string; json?: unknown };
    if (b.type === 'json' && b.json) return b.json as { items?: RawItem[] };
    if (b.type === 'text' && b.text) {
      try {
        return JSON.parse(b.text) as { items?: RawItem[] };
      } catch {
        /* 다음 블록 */
      }
    }
  }
  return null;
}

// 이 모듈이 로드되면 스스로 등록한다. OCR 프로바이더와 같은 방식이다.
// 앱은 useApp.ts 에서 한 번 import 하고, Node 통합 점검은 import 하지 않으므로
// 등록이 비어 있어 생성이 건너뛰어진다.
registerItemGenerator((req) => generateItems(req));
