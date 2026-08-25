/**
 * 생성된 문항이 문제은행에 들어갈 자격이 있는가 — **순수 함수만.**
 *
 * 네트워크 코드(generateItems.ts)와 갈라 둔 이유가 둘 있다.
 *   1) 이 관문이야말로 테스트가 필요한데, 같은 파일에 두면 테스트가
 *      expo-secure-store → react-native 까지 끌고 와서 못 돈다.
 *   2) 관문은 모델이 무엇을 돌려주든 독립적으로 성립해야 한다.
 *
 * 관문은 테스트 없이 두면 조용히 열린다. 열려도 화면은 멀쩡해 보인다.
 */
import type { Difficulty, DistractorRule, ItemFormat, SubjectKey } from '../types';

/**
 * 오답 규칙은 여기 있는 것만 쓴다.
 *
 * 프롬프트에 적어 두는 것만으로는 부족하다 — 실제로 `causal_reverse`, `negation` 처럼
 * 없는 이름이 나왔다. 그대로 저장하면 오답 원인 5분류(SPEC 5)가 조용히 오분류한다.
 * 화면은 멀쩡하고 처방만 틀린다.
 */
export const KNOWN_RULES = new Set<DistractorRule>([
  'concept_confusion',
  'scope_error',
  'causal_reversal',
  'numeric_distortion',
  'partial_truth',
]);

export interface GeneratedChoice {
  text: string;
  /** 참 진술이면 근거가 된 개념 문장 (원문 그대로) */
  fromConcept?: string;
  /** 오답이면 어떤 규칙으로 훼손했는지 */
  rule?: DistractorRule;
  /** 이 선택지를 고른 아이에게 보여줄 한 줄 */
  explanation?: string;
}

export interface GeneratedItem {
  difficulty: Extract<Difficulty, 'applied' | 'advanced'>;
  format: ItemFormat;
  stem: string;
  choices?: GeneratedChoice[];
  /** mc_* 는 정답 선택지의 index, short/step 은 answer 를 쓴다 */
  answerIndex?: number;
  answer?: string;
  solutionSteps: string[];
  targetTimeSec: number;
  skillTags: string[];
  /** 계산이 답인가, 인용된 개념이 답인가 (수학 관문 판정에 쓴다) */
  truthBasis: 'computed' | 'concept';
}

/** 모르는 규칙 이름은 없는 것으로 본다. 그러면 그 선택지가 설명되지 않아 문항이 버려진다. */
export function toRule(v: string | undefined): DistractorRule | undefined {
  const t = v?.trim();
  return t && KNOWN_RULES.has(t as DistractorRule) ? (t as DistractorRule) : undefined;
}

/**
 * 규칙 4 검사 — 인용이 원문과 정확히 같은가.
 *
 * 지침에 적어 두는 것과 실제로 지켜지는 것은 다르다. 요약된 인용을 통과시키면
 * 아이는 유인물에 없는 문장을 근거라고 읽게 된다.
 */
export function isGrounded(item: GeneratedItem, concepts: string[]): boolean {
  if (!item.choices) return true; // 서술형은 선택지 근거가 없다
  const known = new Set(concepts);
  const cited = item.choices.filter((c) => c.fromConcept);
  if (cited.length === 0) return false; // 참 진술이 하나도 인용되지 않았다
  if (!cited.every((c) => known.has(c.fromConcept as string))) return false;
  // 모든 선택지가 인용이거나 밝혀진 훼손이어야 한다
  return item.choices.every((c) => c.fromConcept || c.rule);
}

/** 규칙 3 — 수학에서 계산이 답인 문항은 여기서 검증할 수 없으므로 내보내지 않는다 */
export function passesMathGate(item: GeneratedItem, subject: SubjectKey): boolean {
  return subject !== 'math' || item.truthBasis === 'concept';
}

export function clampTime(v: number | undefined, d: Difficulty): number {
  const fallback = d === 'advanced' ? 90 : 55;
  if (!v || !Number.isFinite(v)) return fallback;
  return Math.min(180, Math.max(20, Math.round(v)));
}
