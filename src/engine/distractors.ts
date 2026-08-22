/**
 * 오답 선택지 생성 규칙 5종 — SPEC 3.2
 *
 * 절대 규칙 (CLAUDE.md 4):
 *   source_span 없는 진술은 선택지로 쓰지 않는다.
 *   근거 없는 선택지는 아이가 틀린 걸 외우게 만든다.
 *
 * 그래서 이 모듈의 입력은 "원문에서 검증된 참 진술"뿐이고,
 * 오답은 그 참 진술을 규칙에 따라 훼손해서 만든다.
 * 훼손 지점(mutation)을 같이 돌려주므로 해설에서 어디가 틀렸는지 정확히 짚을 수 있다.
 */
import type { Choice, DistractorRule, SubjectKey } from '../types';
import { CONNECTIVE_OPPOSITE } from './blanks';

/** 원문에서 위치가 확인된 참 진술. 이것 없이는 아무 선택지도 만들 수 없다. */
export interface TrueStatement {
  text: string;
  sourceSpan: { captureId: string; start: number; end: number };
  /** 이 진술이 속한 단원의 형제 개념들. concept_confusion에 쓰인다 */
  siblingTerms?: string[];
}

export interface Distractor {
  text: string;
  rule: DistractorRule;
  /** 무엇을 무엇으로 바꿨는지. 해설 문구를 여기서 만든다 */
  mutation: { from: string; to: string; at: number };
  /** 훼손 전 참 진술의 근거. 해설에서 원문을 되짚어 준다 */
  basedOn: TrueStatement['sourceSpan'];
}

/* ═══════════════ 규칙 1. concept_confusion ═══════════════ */

/** 같은 단원의 인접 개념으로 치환한다 (등압선 ↔ 등온선). */
export function conceptConfusion(st: TrueStatement): Distractor | null {
  const siblings = st.siblingTerms ?? [];
  for (const term of siblings) {
    const at = st.text.indexOf(term);
    if (at < 0) continue;
    const swap = pickSibling(term, siblings);
    if (!swap) continue;
    return {
      text: st.text.slice(0, at) + swap + st.text.slice(at + term.length),
      rule: 'concept_confusion',
      mutation: { from: term, to: swap, at },
      basedOn: st.sourceSpan,
    };
  }
  return null;
}

/** 글자가 겹칠수록 헷갈리기 좋은 짝이다. 등압선 ↔ 등온선처럼. */
function pickSibling(term: string, pool: string[]): string | null {
  const others = pool.filter((t) => t !== term);
  if (!others.length) return null;
  let best: string | null = null;
  let bestScore = -1;
  for (const o of others) {
    const score = sharedPrefix(term, o) + sharedSuffix(term, o);
    if (score > bestScore) {
      bestScore = score;
      best = o;
    }
  }
  return best;
}

const sharedPrefix = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  return i;
};
const sharedSuffix = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i += 1;
  return i;
};

/* ═══════════════ 규칙 2. scope_error ═══════════════ */

/** 모든 ↔ 일부, 항상 ↔ 때때로. 범위를 흔들면 참이 거짓이 된다. */
const SCOPE_PAIRS: Array<[string, string]> = [
  ['모든', '일부'],
  ['항상', '때때로'],
  ['반드시', '대체로'],
  ['전혀', '거의'],
  ['언제나', '가끔'],
  ['모두', '일부만'],
  ['어느 것도', '어떤 것은'],
  ['최대', '최소'],
  ['이상', '이하'],
  ['초과', '미만'],
];

export function scopeError(st: TrueStatement): Distractor | null {
  for (const [a, b] of SCOPE_PAIRS) {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const at = st.text.indexOf(from);
      if (at < 0) continue;
      return {
        text: st.text.slice(0, at) + to + st.text.slice(at + from.length),
        rule: 'scope_error',
        mutation: { from, to, at },
        basedOn: st.sourceSpan,
      };
    }
  }
  return null;
}

/* ═══════════════ 규칙 3. causal_reversal ═══════════════ */

/** 원인과 결과를 뒤바꾼다. 문장은 자연스러운데 인과가 거꾸로다. */
const CAUSAL_SPLIT: RegExp[] = [
  /(.+?)\s*때문에\s*(.+)/,
  /(.+?)\s*(?:으)?므로\s*(.+)/,
  /(.+?)\s*하면\s*(.+)/,
  /(.+?)\s*이?라서\s*(.+)/,
  /(.+?)\s*(?:여|아|어)서\s*(.+)/,
];

export function causalReversal(st: TrueStatement): Distractor | null {
  // (a) 인과문의 앞뒤를 뒤집는다
  for (const re of CAUSAL_SPLIT) {
    const m = st.text.match(re);
    if (!m) continue;
    const cause = m[1].trim();
    const effect = m[2].trim().replace(/[.。]$/, '');
    if (cause.length < 3 || effect.length < 3) continue;
    return {
      text: effect + ' 때문에 ' + cause + '.',
      rule: 'causal_reversal',
      mutation: { from: cause + ' → ' + effect, to: effect + ' → ' + cause, at: 0 },
      basedOn: st.sourceSpan,
    };
  }

  // (b) 접속어만 뒤집어도 논리는 반대가 된다
  for (const [from, to] of Object.entries(CONNECTIVE_OPPOSITE)) {
    const at = st.text.indexOf(from);
    if (at < 0) continue;
    return {
      text: st.text.slice(0, at) + to + st.text.slice(at + from.length),
      rule: 'causal_reversal',
      mutation: { from, to, at },
      basedOn: st.sourceSpan,
    };
  }
  return null;
}

/* ═══════════════ 규칙 4. numeric_distortion ═══════════════ */

const NUM_RE = /(\d+(?:\.\d+)?)/;

/** 정답 수치를 ±1단계 스케일로 옮긴다. 자릿수가 틀린 걸 알아채는지 본다. */
export function numericDistortion(st: TrueStatement, step: 1 | -1 = 1): Distractor | null {
  const m = st.text.match(NUM_RE);
  if (!m || m.index === undefined) return null;
  const raw = m[1];
  const n = Number(raw);
  if (!Number.isFinite(n) || n === 0) return null;

  const shifted = scaleStep(n, step);
  if (shifted === n) return null;
  const to = format(shifted, raw);

  return {
    text: st.text.slice(0, m.index) + to + st.text.slice(m.index + raw.length),
    rule: 'numeric_distortion',
    mutation: { from: raw, to, at: m.index },
    basedOn: st.sourceSpan,
  };
}

/**
 * "한 단계"의 정의: 1·2·5·10 눈금에서 한 칸 옮긴다.
 * 100 → 200(위) / 50(아래). 무작정 ×10 하면 티가 나서 오답으로 안 고른다.
 */
function scaleStep(n: number, dir: 1 | -1): number {
  const sign = Math.sign(n);
  const abs = Math.abs(n);
  const exp = Math.floor(Math.log10(abs));
  const mant = abs / 10 ** exp; // 1 <= mant < 10
  const ladder = [1, 2, 5];
  let idx = ladder.findIndex((v) => v >= mant - 1e-9);
  if (idx < 0) idx = ladder.length; // mant > 5 → 다음 자리의 1
  let flat = idx + exp * ladder.length + dir;
  const e = Math.floor(flat / ladder.length);
  const i = ((flat % ladder.length) + ladder.length) % ladder.length;
  return sign * ladder[i] * 10 ** e;
}

function format(v: number, like: string): string {
  const decimals = like.includes('.') ? like.split('.')[1].length : 0;
  const out = decimals > 0 ? v.toFixed(decimals) : String(Math.round(v * 1000) / 1000);
  return out;
}

/* ═══════════════ 규칙 5. partial_truth ═══════════════ */

/** 앞부분은 맞고 뒷부분만 틀리게. 다섯 규칙 중 가장 어렵다. */
export function partialTruth(st: TrueStatement): Distractor | null {
  const pivot = findClausePivot(st.text);
  if (pivot < 0) return null;

  const head = st.text.slice(0, pivot);
  const tail = st.text.slice(pivot);

  // 뒷절만 훼손한다. 앞절이 맞아서 방심하게 만드는 것이 이 규칙의 핵심.
  const tailStatement: TrueStatement = { ...st, text: tail };
  const broken =
    scopeError(tailStatement) ??
    numericDistortion(tailStatement) ??
    conceptConfusion(tailStatement) ??
    negatePredicate(tailStatement);
  if (!broken) return null;

  return {
    text: head + broken.text,
    rule: 'partial_truth',
    mutation: { from: broken.mutation.from, to: broken.mutation.to, at: pivot + broken.mutation.at },
    basedOn: st.sourceSpan,
  };
}

/** 뒷절이 시작되는 지점. 연결어미 뒤를 절 경계로 본다. */
function findClausePivot(text: string): number {
  const marks = ['고, ', '며, ', '지만 ', '으며 ', '하고 ', ', ', '어서 ', '이고 '];
  for (const mk of marks) {
    const i = text.indexOf(mk);
    if (i > 4 && i < text.length - 6) return i + mk.length;
  }
  return -1;
}

/**
 * 마지막 수단. 서술어를 반대말로 뒤집는다.
 *
 * 이 표가 좁으면 partial_truth 가 거의 만들어지지 않고,
 * 그러면 4지선다가 "오답 3개를 못 채워서" 통째로 버려진다.
 * 중1 교과서에 실제로 나오는 서술어 위주로 채운다.
 */
function negatePredicate(st: TrueStatement): Distractor | null {
  const PAIRS: Array<[string, string]> = [
    ['증가한다', '감소한다'],
    ['커진다', '작아진다'],
    ['높아진다', '낮아진다'],
    ['빨라진다', '느려진다'],
    ['상승한다', '하강한다'],
    ['활발해진다', '둔해진다'],
    ['강하다', '약하다'],
    ['많다', '적다'],
    ['크다', '작다'],
    ['높다', '낮다'],
    ['길다', '짧다'],
    ['빠르다', '느리다'],
    ['같다', '다르다'],
    ['비례한다', '반비례한다'],
  ];

  const swaps: Array<[RegExp, string]> = [
    ...PAIRS.flatMap(([a, b]): Array<[RegExp, string]> => [
      [new RegExp(a), b],
      [new RegExp(b), a],
    ]),
    // 어미까지 포함해야 문장이 자연스럽게 남는다
    [/한다(?=[.\s]|$)/, '하지 않는다'],
    [/된다(?=[.\s]|$)/, '되지 않는다'],
    [/있다(?=[.\s]|$)/, '없다'],
    [/없다(?=[.\s]|$)/, '있다'],
    [/이다(?=[.\s]|$)/, '이 아니다'],
  ];
  for (const [re, to] of swaps) {
    const m = st.text.match(re);
    if (!m || m.index === undefined) continue;
    return {
      text: st.text.replace(re, to),
      rule: 'partial_truth',
      mutation: { from: m[0], to, at: m.index },
      basedOn: st.sourceSpan,
    };
  }
  return null;
}

/* ═══════════════ 수학 전용 ═══════════════ */

/**
 * 수학 오답은 문장이 아니라 계산 실수를 재현한다.
 * 여기서 나온 값은 오답 원인 분류(SPEC 5)의 calc_slip 판정에 그대로 쓰인다.
 */
export function mathDistractors(answer: number): Array<{ value: number; rule: DistractorRule }> {
  const out: Array<{ value: number; rule: DistractorRule }> = [];
  if (answer !== 0) out.push({ value: -answer, rule: 'sign_error' });
  out.push({ value: answer + 1, rule: 'off_by_one' });
  out.push({ value: answer - 1, rule: 'off_by_one' });
  if (answer !== 0) out.push({ value: round6(1 / answer), rule: 'reciprocal_error' });
  return out.filter((d) => Number.isFinite(d.value) && d.value !== answer);
}

const round6 = (v: number) => Math.round(v * 1e6) / 1e6;

/* ═══════════════ 선택지 조립 ═══════════════ */

/**
 * 규칙과 생성 함수의 짝. 함수 이름(fn.name)에 의존하지 않는다 —
 * 릴리스 빌드에서 이름이 뭉개지면 우선순위가 조용히 무너진다.
 */
const GENERATORS: Array<{ rule: DistractorRule; make: (st: TrueStatement) => Distractor | null }> = [
  { rule: 'concept_confusion', make: conceptConfusion },
  { rule: 'causal_reversal', make: causalReversal },
  { rule: 'partial_truth', make: partialTruth },
  { rule: 'scope_error', make: scopeError },
  { rule: 'numeric_distortion', make: numericDistortion },
];

/** 과목별로 잘 듣는 규칙이 다르다 (SPEC 3.2의 "주 적용" 열) */
const SUBJECT_PREFERENCE: Record<SubjectKey, DistractorRule[]> = {
  science: ['concept_confusion', 'causal_reversal', 'numeric_distortion', 'partial_truth', 'scope_error'],
  social: ['causal_reversal', 'concept_confusion', 'numeric_distortion', 'scope_error', 'partial_truth'],
  korean: ['partial_truth', 'scope_error', 'causal_reversal', 'concept_confusion', 'numeric_distortion'],
  english: ['partial_truth', 'scope_error', 'concept_confusion', 'causal_reversal', 'numeric_distortion'],
  math: ['numeric_distortion', 'scope_error', 'partial_truth', 'concept_confusion', 'causal_reversal'],
};

/** 한 참 진술에서 서로 다른 규칙의 오답을 최대 n개 만든다. */
export function generateDistractors(st: TrueStatement, subject: SubjectKey, n = 3): Distractor[] {
  const pref = SUBJECT_PREFERENCE[subject];
  const made = new Map<DistractorRule, Distractor>();

  const ordered = [...GENERATORS].sort((a, b) => rank(pref, a.rule) - rank(pref, b.rule));

  for (const g of ordered) {
    if (made.size >= n) break;
    const d = g.make(st);
    if (!d) continue;
    if (d.text.trim() === st.text.trim()) continue; // 훼손이 안 됐으면 오답이 아니다
    if (made.has(d.rule)) continue;
    made.set(d.rule, d);
  }
  return [...made.values()];
}

function rank(pref: DistractorRule[], rule: DistractorRule): number {
  const i = pref.indexOf(rule);
  return i < 0 ? 99 : i;
}

export interface BuiltChoices {
  choices: Choice[];
  answerId: string;
  /** 해설. "어디가 왜 틀렸는지"를 규칙에서 그대로 뽑는다 */
  explanations: Record<string, string>;
}

/** "옳은 것 고르기" — 정답 1개(참) + 오답 3개(그 참 진술을 훼손한 것) */
export function buildMcCorrect(truth: TrueStatement, subject: SubjectKey): BuiltChoices | null {
  const distractors = generateDistractors(truth, subject, 3);
  if (distractors.length < 3) return null; // 3개를 못 채우면 문항을 만들지 않는다

  const answer: Choice = { id: 'c0', text: truth.text, sourceSpan: truth.sourceSpan };
  const wrong = distractors.map((d, i) => ({
    id: 'c' + (i + 1),
    text: d.text,
    distractorRule: d.rule,
  }));

  const explanations: Record<string, string> = { c0: '원문 그대로의 진술입니다.' };
  distractors.forEach((d, i) => {
    explanations['c' + (i + 1)] = explain(d);
  });

  return { choices: shuffleStable([answer, ...wrong]), answerId: 'c0', explanations };
}

/**
 * "옳지 않은 것 고르기" — 정답 1개(틀린 진술) + 나머지 3개가 모두 원문에서 검증된 참 진술 (SPEC 3.2)
 * 참 진술이 3개 모이지 않으면 문항을 만들지 않는다.
 */
export function buildMcIncorrect(
  truths: TrueStatement[],
  subject: SubjectKey,
): BuiltChoices | null {
  const verified = truths.filter((t) => !!t.sourceSpan); // 규칙 4
  if (verified.length < 4) return null;

  const [seed, ...rest] = verified;
  const distractors = generateDistractors(seed, subject, 1);
  if (!distractors.length) return null;

  const falseChoice: Choice = {
    id: 'c0',
    text: distractors[0].text,
    distractorRule: distractors[0].rule,
  };
  const trueChoices = rest.slice(0, 3).map((t, i) => ({
    id: 'c' + (i + 1),
    text: t.text,
    sourceSpan: t.sourceSpan,
  }));
  if (trueChoices.length < 3) return null;

  const explanations: Record<string, string> = { c0: explain(distractors[0]) };
  trueChoices.forEach((c) => {
    explanations[c.id] = '원문에서 확인되는 참 진술입니다.';
  });

  return { choices: shuffleStable([falseChoice, ...trueChoices]), answerId: 'c0', explanations };
}

const RULE_KO: Record<DistractorRule, string> = {
  concept_confusion: '인접 개념 바꿔치기',
  scope_error: '범위 표현 왜곡',
  causal_reversal: '인과 뒤집기',
  numeric_distortion: '수치 자릿수 왜곡',
  partial_truth: '앞은 맞고 뒤가 틀림',
  sign_error: '부호 실수',
  order_error: '연산 순서 실수',
  reciprocal_error: '역수 실수',
  off_by_one: '1 차이',
};

/** 사과하지 않는다. 어디가 왜 틀렸는지만 말한다 (SPEC 9). */
function explain(d: Distractor): string {
  return RULE_KO[d.rule] + ': 원문의 "' + d.mutation.from + '"이(가) "' + d.mutation.to + '"로 바뀌었습니다.';
}

/**
 * 같은 문항은 언제 봐도 선택지 순서가 같아야 한다.
 * 순서가 매번 바뀌면 아이가 "3번이 답이었는데" 같은 잘못된 기억을 만든다.
 */
function shuffleStable<T extends { id: string; text: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => hash(a.text) - hash(b.text));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
