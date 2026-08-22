/**
 * 시험지 분석 & 동일 교과서 기출 벤치마크 — SPEC 12장
 *
 * 두 가지를 같은 파이프라인으로 처리한다:
 *   (a) 예원학교 실제 시험지  → paper_analysis, past_exam_freq 갱신
 *   (b) 같은 교과서 타 학교 기출 → benchmark, 유형·난이도 목표치
 *
 * 원본 문항은 DB에 복제하지 않는다. 비율과 패턴 통계만 남긴다 (CLAUDE.md 규칙 2).
 */
import type { Difficulty, ItemFormat, SubjectKey } from '../types';

/* ─────────────────── 파싱 결과 ─────────────────── */

export interface ParsedQuestion {
  number: number;
  points: number | null;
  stem: string;
  choiceCount: number; // 0이면 서술/단답
  choiceLengths: number[];
  hasPassage: boolean; // 지문 동반
  hasFigure: boolean; // 표·그래프·그림 동반
  conditionCount: number; // 발문 내 조건 개수 (ㄱㄴㄷ, <보기>, 단서절)
  matchedStandards: string[]; // 교과서 단원 텍스트와 대조해 추정
  solveSteps: number | null; // 수학만. SymPy로 산출
}

export interface PaperMeta {
  id: string;
  scope: 'school' | 'benchmark';
  schoolName: string | null; // benchmark는 익명화 가능
  subject: SubjectKey;
  grade: 1;
  term: string; // '2026-1'
  examKind: 'midterm' | 'final';
  textbookIsbn: string | null; // 벤치마크는 이게 같아야 의미가 있다
  totalPoints: number;
}

/* ─────────────────── 난이도 추정 ─────────────────── */

/**
 * LLM 단독 판단 금지. 아래 5개 신호를 가중합한다 (SPEC 12.2).
 * 반환값 0~1 → 구간으로 basic/applied/advanced 매핑.
 */
export function estimateDifficulty(q: ParsedQuestion, maxPoints: number): {
  score: number;
  level: Difficulty;
  signals: Record<string, number>;
} {
  const s = {
    standards: norm(q.matchedStandards.length, 1, 3),
    conditions: norm(q.conditionCount, 0, 4),
    steps: q.solveSteps === null ? 0.5 : norm(q.solveSteps, 1, 5),
    material: q.hasPassage || q.hasFigure ? 1 : 0,
    points: maxPoints > 0 && q.points !== null ? norm(q.points, 2, maxPoints) : 0.5,
  };

  const score =
    0.3 * s.standards + 0.2 * s.conditions + 0.25 * s.steps + 0.15 * s.material + 0.1 * s.points;

  const level: Difficulty = score < 0.38 ? 'basic' : score < 0.68 ? 'applied' : 'advanced';
  return { score: round3(score), level, signals: s };
}

const norm = (v: number, lo: number, hi: number) =>
  hi === lo ? 0.5 : Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
const round3 = (v: number) => Math.round(v * 1000) / 1000;

/* ─────────────────── 발문 패턴 ─────────────────── */

export const STEM_PATTERNS: Array<{ key: string; label: string; re: RegExp }> = [
  { key: 'not_correct', label: '옳지 않은 것', re: /옳지\s*않은|적절하지\s*않은|틀린\s*것/ },
  { key: 'correct', label: '옳은 것', re: /옳은\s*것|적절한\s*것|알맞은\s*것/ },
  { key: 'all_that_apply', label: '모두 고른 것', re: /모두\s*고른|모두\s*고르/ },
  { key: 'explain', label: '이유를 서술', re: /서술하시오|설명하시오|쓰시오|근거를/ },
  { key: 'order', label: '순서 배열', re: /순서대로|배열하|나열하/ },
  { key: 'calculate', label: '값을 구하기', re: /값을\s*구하|구하시오/ },
  { key: 'infer', label: '추론', re: /추론|짐작할\s*수\s*있는|알\s*수\s*있는/ },
];

export function detectStemPattern(stem: string): string[] {
  return STEM_PATTERNS.filter((p) => p.re.test(stem)).map((p) => p.key);
}

export function inferFormat(q: ParsedQuestion): ItemFormat {
  if (q.choiceCount >= 4) {
    return detectStemPattern(q.stem).includes('not_correct') ? 'mc_incorrect' : 'mc_correct';
  }
  if (detectStemPattern(q.stem).includes('explain')) return 'step';
  return 'short';
}

/* ─────────────────── 분석 결과 ─────────────────── */

export interface PaperAnalysis {
  paperId: string;
  meta: PaperMeta;
  questionCount: number;
  formatMix: Record<ItemFormat, number>; // 비율 합 1
  difficultyMix: Record<Difficulty, number>;
  unitWeight: Array<{ standardCode: string; points: number; ratio: number }>;
  stemPatterns: Array<{ key: string; label: string; count: number }>;
  avgChoiceLength: number;
  /** 표본 신뢰도. 3부 미만이면 참고치로만 쓴다 */
  sampleNote: string | null;
}

export function analyzePaper(meta: PaperMeta, questions: ParsedQuestion[], sampleSize = 1): PaperAnalysis {
  const maxPoints = Math.max(...questions.map((q) => q.points ?? 0), 0);

  const formatMix = emptyCount<ItemFormat>(['blank', 'mc_correct', 'mc_incorrect', 'short', 'step']);
  const difficultyMix = emptyCount<Difficulty>(['basic', 'applied', 'advanced']);
  const unitPoints = new Map<string, number>();
  const patternCount = new Map<string, number>();
  let choiceLenSum = 0;
  let choiceLenCount = 0;

  for (const q of questions) {
    formatMix[inferFormat(q)] += 1;
    difficultyMix[estimateDifficulty(q, maxPoints).level] += 1;

    for (const code of q.matchedStandards) {
      unitPoints.set(code, (unitPoints.get(code) ?? 0) + (q.points ?? 0) / q.matchedStandards.length);
    }
    for (const key of detectStemPattern(q.stem)) {
      patternCount.set(key, (patternCount.get(key) ?? 0) + 1);
    }
    for (const len of q.choiceLengths) {
      choiceLenSum += len;
      choiceLenCount += 1;
    }
  }

  const n = questions.length || 1;
  const totalPoints = [...unitPoints.values()].reduce((a, b) => a + b, 0) || 1;

  return {
    paperId: meta.id,
    meta,
    questionCount: questions.length,
    formatMix: ratio(formatMix, n),
    difficultyMix: ratio(difficultyMix, n),
    unitWeight: [...unitPoints.entries()]
      .map(([standardCode, points]) => ({ standardCode, points: round3(points), ratio: round3(points / totalPoints) }))
      .sort((a, b) => b.points - a.points),
    stemPatterns: [...patternCount.entries()]
      .map(([key, count]) => ({ key, label: STEM_PATTERNS.find((p) => p.key === key)!.label, count }))
      .sort((a, b) => b.count - a.count),
    avgChoiceLength: choiceLenCount ? Math.round(choiceLenSum / choiceLenCount) : 0,
    sampleNote: sampleSize < 3 ? `표본 ${sampleSize}부 기준 — 참고치` : null,
  };
}

function emptyCount<K extends string>(keys: K[]): Record<K, number> {
  return Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
}
function ratio<K extends string>(counts: Record<K, number>, n: number): Record<K, number> {
  return Object.fromEntries(
    Object.entries(counts).map(([k, v]) => [k, round3((v as number) / n)]),
  ) as Record<K, number>;
}

/* ─────────────────── 우리 은행과의 갭 ─────────────────── */

export interface BankGap {
  dimension: 'format' | 'difficulty';
  key: string;
  target: number; // 시험지/벤치마크 비율
  current: number; // 우리 문제은행 비율
  gap: number;
  action: string;
}

/**
 * 분석만 하고 끝나면 의미가 없다. 세션 빌더가 쓸 보정 지시를 만든다.
 * 표본 3부 미만이면 보정 강도를 절반으로 낮춘다.
 */
export function computeGaps(
  analysis: PaperAnalysis,
  bank: { formatMix: Record<string, number>; difficultyMix: Record<string, number> },
  sampleSize = 1,
): BankGap[] {
  const strength = sampleSize < 3 ? 0.5 : sampleSize < 6 ? 0.8 : 1;
  const gaps: BankGap[] = [];

  const push = (dimension: BankGap['dimension'], target: Record<string, number>, current: Record<string, number>) => {
    for (const [key, t] of Object.entries(target)) {
      const c = current[key] ?? 0;
      const gap = (t - c) * strength;
      if (Math.abs(gap) < 0.08) continue;
      gaps.push({
        dimension,
        key,
        target: t,
        current: c,
        gap: round3(gap),
        action:
          gap > 0
            ? `${label(dimension, key)} 문항 생성을 대기열 상단으로 (${pct(c)} → 목표 ${pct(t)})`
            : `${label(dimension, key)} 비중을 낮춤 (${pct(c)} → 목표 ${pct(t)})`,
      });
    }
  };

  push('format', analysis.formatMix, bank.formatMix);
  push('difficulty', analysis.difficultyMix, bank.difficultyMix);

  return gaps.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
}

const FORMAT_KO: Record<string, string> = {
  blank: '괄호 넣기',
  mc_correct: '옳은 것 고르기',
  mc_incorrect: '옳지 않은 것 고르기',
  short: '단답',
  step: '서술형',
};
const DIFF_KO: Record<string, string> = { basic: '기초', applied: '응용', advanced: '심화' };
const label = (d: BankGap['dimension'], k: string) => (d === 'format' ? FORMAT_KO[k] : DIFF_KO[k]) ?? k;
const pct = (v: number) => `${Math.round(v * 100)}%`;

/* ─────────────────── 출제확률 반영 ─────────────────── */

/**
 * 실제 시험지가 들어오면 unit_forecast.past_exam_freq가 비로소 채워진다.
 * 이 값이 0이면 SPEC 7.2의 출제확률 공식은 나머지 세 항으로만 돌아간다.
 */
export function toPastExamFreq(analyses: PaperAnalysis[]): Map<string, number> {
  const acc = new Map<string, number>();
  const schoolPapers = analyses.filter((a) => a.meta.scope === 'school');
  if (schoolPapers.length === 0) return acc;

  for (const a of schoolPapers) {
    for (const u of a.unitWeight) {
      acc.set(u.standardCode, (acc.get(u.standardCode) ?? 0) + u.ratio);
    }
  }
  const max = Math.max(...acc.values(), 1);
  for (const [k, v] of acc) acc.set(k, round3(v / max));
  return acc;
}

/** 문항 생성 프롬프트에 주입할 학교 성향 요약 */
export function buildStyleHint(analysis: PaperAnalysis): string {
  const top = analysis.stemPatterns.slice(0, 3);
  const lines = [
    `이 학교의 ${analysis.meta.subject} 출제 성향 (${analysis.meta.term} ${analysis.meta.examKind === 'midterm' ? '중간' : '기말'}, ${analysis.questionCount}문항):`,
    `- 유형: ${Object.entries(analysis.formatMix).filter(([, v]) => v > 0).map(([k, v]) => `${FORMAT_KO[k]} ${pct(v)}`).join(', ')}`,
    `- 난이도: 기초 ${pct(analysis.difficultyMix.basic)} / 응용 ${pct(analysis.difficultyMix.applied)} / 심화 ${pct(analysis.difficultyMix.advanced)}`,
    `- 자주 쓰는 발문: ${top.map((p) => `${p.label}(${p.count}회)`).join(', ')}`,
    `- 선택지 평균 길이: ${analysis.avgChoiceLength}자`,
  ];
  if (analysis.sampleNote) lines.push(`- ⚠ ${analysis.sampleNote}`);
  return lines.join('\n');
}
