/**
 * 세션 조립 — SPEC 1 (타임박스) · SPEC 2 (요일 로테이션)
 *
 * 문항 수는 고정값이 아니다. target_time_sec 합계로 채운다.
 * 세션은 끝이 있어야 한다 (CLAUDE.md 규칙 6). 오늘 분량이 끝나면 끝난 화면을 보여준다.
 *
 * 이 모듈은 DB를 모른다. 후보 목록을 받아 계획을 돌려주는 순수 함수다.
 */
import type {
  Difficulty,
  ItemFormat,
  SessionPhase,
  SessionPlan,
  SessionStage,
  SourceScope,
  SubjectKey,
} from '../types';
import { isDueForExam, overdueDays, ymd } from './spacedRepetition';
import { josa } from './josa';
import type { SubjectProgress } from './progression';
import { SUBJECT_KO } from '../labels';

/* ═══════════════ 진행 순서 (SPEC 1) ═══════════════ */

/**
 * 기초는 두 번 돈다: 공통 자료로 한 번, 내가 올린 자료로 한 번.
 *
 * 순서가 중요하다. 표준 개념을 먼저 세우고, 그 위에 오늘 배운 것을 얹는다.
 * 반대로 하면 유인물의 낯선 표현이 개념보다 먼저 들어와서 아이가 헤맨다.
 */
export const PHASE_ORDER: SessionPhase[] = [
  'common_concept',
  'common_basic',
  'mine_concept',
  'mine_basic',
  'applied',
  'advanced',
];

export const PHASE_SPEC: Record<
  SessionPhase,
  { kind: 'concept' | 'items'; difficulty: Difficulty; scope: SourceScope | null; stage: SessionStage; label: string }
> = {
  common_concept: { kind: 'concept', difficulty: 'basic', scope: 'common', stage: 'concept', label: '공통 개념' },
  common_basic: { kind: 'items', difficulty: 'basic', scope: 'common', stage: 'basic', label: '공통 문제' },
  mine_concept: { kind: 'concept', difficulty: 'basic', scope: 'mine', stage: 'concept', label: '내 자료 개념' },
  mine_basic: { kind: 'items', difficulty: 'basic', scope: 'mine', stage: 'basic', label: '내 자료 문제' },
  applied: { kind: 'items', difficulty: 'applied', scope: null, stage: 'applied', label: '응용' },
  advanced: { kind: 'items', difficulty: 'advanced', scope: null, stage: 'advanced', label: '심화' },
};

/* ═══════════════ 타임박스 (SPEC 1) ═══════════════ */

/**
 * SPEC 1의 concept+basic 예산을 공통/내 자료 넷으로 쪼갠 것.
 * 합계는 그대로다 — 국·영·사·과 420초, 수학 780초.
 */
export const PHASE_BUDGET: Record<'default' | 'math', Record<SessionPhase, number>> = {
  default: {
    common_concept: 90,
    common_basic: 120,
    mine_concept: 90,
    mine_basic: 120,
    applied: 300,
    advanced: 180,
  },
  math: {
    common_concept: 150,
    common_basic: 240,
    mine_concept: 150,
    mine_basic: 240,
    applied: 600,
    advanced: 420,
  },
};

export const SUBJECT_BUDGET_SEC: Record<SubjectKey, number> = {
  korean: 900,
  english: 900,
  social: 900,
  science: 900,
  math: 1800,
};

export const budgetFor = (s: SubjectKey) => PHASE_BUDGET[s === 'math' ? 'math' : 'default'];

/* ═══════════════ 요일 로테이션 (SPEC 2) ═══════════════ */

export interface RotationDay {
  weekday: number; // 0=일
  label: string;
  subjects: SubjectKey[];
  /** 오답 클리닉·휴식처럼 일반 세션이 아닌 날 */
  mode: 'study' | 'clinic' | 'rest';
  minutes: number;
}

export const ROTATION: RotationDay[] = [
  { weekday: 0, label: '일', subjects: [], mode: 'rest', minutes: 0 },
  { weekday: 1, label: '월', subjects: ['math', 'korean'], mode: 'study', minutes: 45 },
  { weekday: 2, label: '화', subjects: ['english', 'science'], mode: 'study', minutes: 30 },
  { weekday: 3, label: '수', subjects: ['math', 'social'], mode: 'study', minutes: 45 },
  { weekday: 4, label: '목', subjects: ['korean', 'science'], mode: 'study', minutes: 30 },
  { weekday: 5, label: '금', subjects: ['math', 'english'], mode: 'study', minutes: 45 },
  { weekday: 6, label: '토', subjects: ['korean', 'math', 'english', 'social', 'science'], mode: 'clinic', minutes: 20 },
];

export const ALL_SUBJECTS: SubjectKey[] = ['korean', 'math', 'english', 'social', 'science'];

/** 시험대비 모드는 5과목 전량 (15×4 + 30 = 90분) */
export const EXAM_MODE_SUBJECTS = ALL_SUBJECTS;

export interface DayPlanInput {
  date: Date;
  /** 오늘 캡처된 유인물의 과목들. 로테이션과 달라도 이 과목을 우선 배치한다 (SPEC 2) */
  capturedToday: SubjectKey[];
  /** 시험까지 남은 일수. 21 이하면 시험대비 모드 */
  daysToExam: number | null;
  examModeLeadDays?: number;
  /** v0.1은 과학 하나만 켠다. CLAUDE.md "지금 상태" 참고 */
  enabledSubjects?: SubjectKey[];
}

export interface DayPlan {
  date: string;
  weekdayLabel: string;
  mode: 'study' | 'clinic' | 'rest' | 'exam';
  subjects: SubjectKey[];
  totalSec: number;
  /** 로테이션에 없었지만 오늘 캡처 때문에 끌어온 과목 */
  promoted: SubjectKey[];
  note: string | null;
}

export function planDay(input: DayPlanInput): DayPlan {
  const lead = input.examModeLeadDays ?? 21;
  const examMode = input.daysToExam !== null && input.daysToExam <= lead && input.daysToExam >= 0;
  const enabled = input.enabledSubjects ?? ALL_SUBJECTS;
  const row = ROTATION[input.date.getDay()];

  if (examMode) {
    const subjects = EXAM_MODE_SUBJECTS.filter((s) => enabled.includes(s));
    return {
      date: ymd(input.date),
      weekdayLabel: row.label,
      mode: 'exam',
      subjects,
      totalSec: subjects.reduce((a, s) => a + SUBJECT_BUDGET_SEC[s], 0),
      promoted: [],
      // 화면은 실제로 도는 과목만 말한다. 한 과목만 켜 놓고 "5과목 전량"이라고
      // 적으면 아이는 시험 범위를 다 돌았다고 믿고 앱을 닫는다.
      note: '시험 D-' + input.daysToExam + ' · ' + examScopeLabel(subjects),
    };
  }

  // 오늘 찍은 유인물이 있으면 그 과목이 먼저다. "오늘 배운 걸 오늘 문제로."
  const base = row.subjects.filter((s) => enabled.includes(s));
  const promoted = input.capturedToday.filter((s) => enabled.includes(s) && !base.includes(s));
  const subjects = [...promoted, ...base];

  if (row.mode === 'rest' && !promoted.length) {
    return {
      date: ymd(input.date),
      weekdayLabel: row.label,
      mode: 'rest',
      subjects: [],
      totalSec: 0,
      promoted: [],
      note: '오늘은 쉬는 날이에요. 밀린 캡처만 정리해도 충분해요.',
    };
  }

  const totalSec =
    row.mode === 'clinic'
      ? row.minutes * 60
      : subjects.reduce((a, s) => a + SUBJECT_BUDGET_SEC[s], 0);

  return {
    date: ymd(input.date),
    weekdayLabel: row.label,
    mode: row.mode === 'rest' ? 'study' : row.mode,
    subjects,
    totalSec,
    promoted,
    note: promoted.length
      ? '오늘 찍은 ' + promoted.map(subjectKo).join('·') + ' 유인물을 먼저 넣었어요.'
      : null,
  };
}

/** 시험대비 모드에서 오늘 실제로 도는 범위. 켜진 과목만 말한다 */
function examScopeLabel(subjects: SubjectKey[]): string {
  if (!subjects.length) return '켜진 과목이 없어요. 설정에서 과목을 먼저 골라 주세요.';
  if (subjects.length === ALL_SUBJECTS.length) return '5과목 전량';
  return subjects.map(subjectKo).join('·') + ' ' + subjects.length + '과목';
}

/* ═══════════════ 문항 선별 ═══════════════ */

export interface PoolItem {
  id: string;
  subject: SubjectKey;
  standardCode: string | null;
  difficulty: Difficulty;
  format: ItemFormat;
  targetTimeSec: number;
  emphasisScore: number; // 0~1
  exposureCount: number;
  reviewStage: number;
  nextDue: string | null;
  createdAt: string; // ISO
  /** 공통 자료에서 나온 문항인가, 내가 올린 자료에서 나온 문항인가 */
  scope: SourceScope;
  /** 수학: verify_variant.py 통과 여부. false면 절대 출제하지 않는다 (CLAUDE.md 규칙 3) */
  verified: boolean;
}

export interface PoolConceptCard {
  id: string;
  subject: SubjectKey;
  standardCode: string | null;
  emphasisScore: number;
  createdAt: string;
  scope: SourceScope;
}

export interface BuildInput {
  date: Date;
  subject: SubjectKey;
  items: PoolItem[];
  conceptCards: PoolConceptCard[];
  /** 개인 속도 계수. 실제 풀이 속도가 쌓이면 보정된다 */
  speedFactor?: number;
  daysToExam?: number | null;
  /** 성취기준별 숙달도 0~100. 낮은 것을 앞에 놓는다 */
  masteryByStandard?: Record<string, number>;
  /**
   * 시험지 분석이 알려준 목표 유형 비율 (SPEC 12 → 세션 빌더 보정).
   * 표본이 적으면 호출자가 이미 보정 강도를 반영해 넘긴다.
   */
  formatTarget?: Partial<Record<ItemFormat, number>>;
  /** 오답 클리닉: 틀린 적 있는 문항만 */
  clinicOnly?: boolean;
  /** 과목별 단계 진행. 없으면 전부 열린 것으로 본다 (테스트·시험대비 모드) */
  progress?: SubjectProgress;
}

export interface StagePlan {
  phase: SessionPhase;
  stage: SessionStage;
  scope: SourceScope | null;
  label: string;
  budgetSec: number;
  estimatedSec: number;
  itemIds: string[];
  conceptCardIds?: string[];
}

export interface BuiltSession {
  plan: SessionPlan;
  stages: StagePlan[];
  /** 왜 이렇게 짰는지. 검수와 디버깅용 */
  notes: string[];
  /** 후보가 모자라 못 채운 단계 */
  shortfall: Array<{ phase: SessionPhase; missingSec: number }>;
  /** 잠겨서 오늘 세션에 안 들어간 단계 */
  locked: SessionPhase[];
}

export function buildSession(input: BuildInput): BuiltSession {
  const speed = input.speedFactor && input.speedFactor > 0 ? input.speedFactor : 1;
  const budgets = budgetFor(input.subject);
  const daysToExam = input.daysToExam ?? null;
  const today = input.date;
  const notes: string[] = [];
  const shortfall: BuiltSession['shortfall'] = [];

  let pool = input.items.filter((i) => i.subject === input.subject);

  // 수학 미검증 문항은 출제 금지 (CLAUDE.md 규칙 3)
  const unverified = pool.filter((i) => i.subject === 'math' && !i.verified).length;
  if (unverified) notes.push('SymPy 미검증 수학 문항 ' + unverified + '개를 제외했습니다.');
  pool = pool.filter((i) => i.subject !== 'math' || i.verified);

  if (input.clinicOnly) {
    const wrong = pool.filter((i) => i.reviewStage === 0 && i.nextDue !== null);
    if (wrong.length) {
      pool = wrong;
      notes.push('오답 클리닉: 틀린 이력이 있는 문항만 사용합니다.');
    } else {
      // 틀린 게 없는데 클리닉이라고 빈 세션을 주면 안 된다.
      // 개념카드만 덩그러니 나오거나 "풀 문제가 없어요"로 막히면 그날 앱을 닫는다.
      notes.push('틀린 문항이 없어서 평소 세션으로 돌립니다.');
    }
  }

  const formatBonus = buildFormatBonus(pool, input.formatTarget);
  if (Object.keys(formatBonus).length) {
    const boosted = Object.entries(formatBonus)
      .filter(([, v]) => v > 0)
      .map(([k]) => k);
    if (boosted.length) notes.push('시험지 분석 반영: ' + boosted.join(', ') + ' 유형을 끌어올렸습니다.');
  }

  const cards = [...input.conceptCards].filter((c) => c.subject === input.subject);
  const used = new Set<string>();
  const usedCards = new Set<string>();
  const stages: StagePlan[] = [];
  const locked: SessionPhase[] = [];

  // 잠긴 단계는 아예 조립하지 않는다. 열리지 않은 심화를 계획에만 넣어두면
  // "남은 문항"이 부풀어 보이고, 아이는 끝나지 않는 세션을 보게 된다.
  const progress = input.progress;
  const unlocked = (phase: SessionPhase) =>
    phase === 'applied' ? (progress?.appliedUnlocked ?? true)
    : phase === 'advanced' ? (progress?.advancedUnlocked ?? true)
    : true;

  /**
   * 한쪽 자료가 없으면 그 예산을 같은 기초 단계의 다른 쪽으로 넘긴다.
   * 유인물을 아직 안 찍었다고 오늘 학습량이 반으로 줄면 안 된다.
   */
  const has = (scope: SourceScope, kind: 'concept' | 'items') =>
    kind === 'concept'
      ? cards.some((c) => c.scope === scope)
      : pool.some((i) => i.scope === scope && i.difficulty === 'basic');

  const budgetOf = (phase: SessionPhase): number => {
    const spec = PHASE_SPEC[phase];
    let sec = budgets[phase];
    if (spec.scope) {
      const other: SourceScope = spec.scope === 'common' ? 'mine' : 'common';
      const otherPhase = PHASE_ORDER.find(
        (p) => PHASE_SPEC[p].scope === other && PHASE_SPEC[p].kind === spec.kind,
      );
      if (otherPhase && !has(other, spec.kind)) sec += budgets[otherPhase];
    }
    return Math.round(sec * speed);
  };

  for (const phase of PHASE_ORDER) {
    const spec = PHASE_SPEC[phase];

    if (!unlocked(phase)) {
      locked.push(phase);
      continue;
    }

    const budgetSec = budgetOf(phase);

    /* ── 개념카드 단계 ── */
    if (spec.kind === 'concept') {
      const picked = cards
        .filter((c) => c.scope === spec.scope && !usedCards.has(c.id))
        .sort((a, b) => cardScore(b, today, input.masteryByStandard) - cardScore(a, today, input.masteryByStandard))
        // 카드 1장 = 30초
        .slice(0, Math.max(0, Math.floor(budgetSec / 30)));
      picked.forEach((c) => usedCards.add(c.id));

      if (!picked.length) continue; // 빈 단계는 화면에 내보내지 않는다

      stages.push({
        phase,
        stage: spec.stage,
        scope: spec.scope,
        label: spec.label,
        budgetSec,
        estimatedSec: picked.length * 30,
        itemIds: [],
        conceptCardIds: picked.map((c) => c.id),
      });
      continue;
    }

    /* ── 문항 단계 ── */
    const candidates = pool
      .filter((i) => !used.has(i.id))
      .filter((i) => i.difficulty === spec.difficulty)
      .filter((i) => (spec.scope ? i.scope === spec.scope : true))
      .map((i) => ({
        item: i,
        score: itemScore(i, { today, daysToExam, mastery: input.masteryByStandard, formatBonus }),
      }))
      .sort((a, b) => b.score - a.score);

    const picked = fillBudget(candidates, budgetSec, speed);
    picked.forEach((p) => used.add(p.id));

    if (!picked.length) {
      if (spec.scope) shortfall.push({ phase, missingSec: budgetSec });
      continue;
    }

    const estimated = picked.reduce((a, i) => a + Math.round(i.targetTimeSec * speed), 0);
    stages.push({
      phase,
      stage: spec.stage,
      scope: spec.scope,
      label: spec.label,
      budgetSec,
      estimatedSec: estimated,
      itemIds: picked.map((i) => i.id),
    });

    if (estimated < budgetSec * 0.6) shortfall.push({ phase, missingSec: budgetSec - estimated });
  }

  if (shortfall.some((s) => PHASE_SPEC[s.phase].scope === 'mine')) {
    notes.push('오늘 찍은 자료가 없어서 공통 문제로 채웠어요. 유인물을 찍으면 내 자료 단계가 생겨요.');
  }
  if (locked.length) {
    notes.push(progress?.nextStepLabel ?? '');
  }

  const plan: SessionPlan = {
    date: ymd(today),
    subject: input.subject,
    budgetSec: SUBJECT_BUDGET_SEC[input.subject],
    stages: stages.map((s) => ({
      phase: s.phase,
      stage: s.stage,
      scope: s.scope,
      budgetSec: s.budgetSec,
      itemIds: s.itemIds,
      conceptCardIds: s.conceptCardIds,
    })),
  };

  return { plan, stages, notes: notes.filter(Boolean), shortfall, locked };
}

/** 예산이 남는 동안만 담는다. 넘치면 담지 않는다 — 세션은 끝이 있어야 한다. */
function fillBudget(
  candidates: Array<{ item: PoolItem; score: number }>,
  budgetSec: number,
  speed: number,
): PoolItem[] {
  const out: PoolItem[] = [];
  let spent = 0;
  let lastStandard: string | null = null;

  for (const pass of [0, 1]) {
    for (const c of candidates) {
      if (out.includes(c.item)) continue;
      // 1차에서는 같은 성취기준을 연달아 놓지 않는다. 섞여야 기억이 붙는다.
      if (pass === 0 && c.item.standardCode && c.item.standardCode === lastStandard) continue;
      const cost = Math.round(c.item.targetTimeSec * speed);
      if (spent + cost > budgetSec) continue;
      out.push(c.item);
      spent += cost;
      lastStandard = c.item.standardCode;
    }
    if (spent >= budgetSec * 0.9) break;
  }
  return out;
}

function itemScore(
  i: PoolItem,
  ctx: {
    today: Date;
    daysToExam: number | null;
    mastery?: Record<string, number>;
    formatBonus: Partial<Record<ItemFormat, number>>;
  },
): number {
  const state = { reviewStage: i.reviewStage, nextDue: i.nextDue };
  const due = isDueForExam(state, ctx.daysToExam, ctx.today);
  const overdue = Math.min(overdueDays(state, ctx.today), 14) / 14;

  // 오늘·어제 캡처에서 나온 문항. 이 앱의 핵심 약속이 여기에 달려 있다.
  const ageDays = (ctx.today.getTime() - Date.parse(i.createdAt)) / 86400000;
  const freshness = ageDays <= 2 ? 1 : ageDays <= 7 ? 0.4 : 0;

  const masteryGap = i.standardCode && ctx.mastery ? 1 - (ctx.mastery[i.standardCode] ?? 0) / 100 : 0.5;
  const overexposed = Math.min(i.exposureCount, 6) / 6;

  return (
    (due ? 3 : 0) +
    2.5 * overdue +
    2 * freshness +
    1.5 * i.emphasisScore +
    1.2 * masteryGap +
    (ctx.formatBonus[i.format] ?? 0) -
    1 * overexposed
  );
}

function cardScore(c: PoolConceptCard, today: Date, mastery?: Record<string, number>): number {
  const ageDays = (today.getTime() - Date.parse(c.createdAt)) / 86400000;
  const freshness = ageDays <= 2 ? 1 : ageDays <= 7 ? 0.4 : 0;
  const gap = c.standardCode && mastery ? 1 - (mastery[c.standardCode] ?? 0) / 100 : 0.5;
  return 2 * freshness + 1.5 * c.emphasisScore + gap;
}

/**
 * 시험지 분석 결과와 우리 은행 비율의 차이를 점수 보너스로 바꾼다.
 * 서술형이 시험에 25%인데 우리 은행에 0%면 서술형이 위로 올라온다.
 */
function buildFormatBonus(
  pool: PoolItem[],
  target?: Partial<Record<ItemFormat, number>>,
): Partial<Record<ItemFormat, number>> {
  if (!target || !pool.length) return {};
  const n = pool.length;
  const current: Record<string, number> = {};
  for (const i of pool) current[i.format] = (current[i.format] ?? 0) + 1 / n;

  const bonus: Partial<Record<ItemFormat, number>> = {};
  for (const [fmt, t] of Object.entries(target)) {
    const gap = (t ?? 0) - (current[fmt] ?? 0);
    if (Math.abs(gap) < 0.08) continue;
    bonus[fmt as ItemFormat] = Math.max(-1, Math.min(1.5, gap * 3));
  }
  return bonus;
}

/* ═══════════════ 진행 규칙 — 사다리 (SPEC 1) ═══════════════ */

export type LadderAction =
  | { kind: 'advance'; to: SessionStage; extraItems: number; message: string | null }
  | { kind: 'remedial'; round: number; message: string }
  | { kind: 'offer_advanced'; message: string }
  | { kind: 'finish'; message: string };

/** 기초 → 응용 관문 통과선 */
export const BASIC_GATE_ACCURACY = 0.7;

/**
 * 한 세션에서 기초 보충("다시 보기")을 허용하는 최대 횟수.
 *
 * 1로 둔 이유: 두 번째로 같은 관문에 걸렸다는 건 오늘 이 자리에서 더 해봐야
 * 안 된다는 뜻이다. 같은 문항을 세 번째 돌리면 아이는 개념이 아니라 답의 위치를
 * 외우고, 화면은 "아무리 해도 안 끝나는 화면"이 된다 (CLAUDE.md 규칙 6).
 * 틀린 문항은 간격 반복이 내일(+1일)로 다시 잡아 주므로 버려지지 않는다.
 */
export const MAX_REMEDIAL_ROUNDS = 1;

/**
 * 이 밑으로는 정답률로 관문을 막지 않는다.
 * 2문항 중 1개 틀린 걸 "기초 50%"라고 부르면 그 숫자는 거짓이고,
 * 그 거짓 숫자 때문에 오늘 배운 걸 못 보고 세션이 끝난다.
 */
export const GATE_MIN_SAMPLES = 4;

export interface LadderInput {
  /** 방금 끝난 단계 */
  phase: SessionPhase;
  /** 다음에 올 단계. 없으면 세션 끝 */
  nextPhase: SessionPhase | null;
  /** 기초 전체(공통+내 자료) 누적 성적. 기초 안에서는 중간 판정을 하지 않는다 */
  basicCorrect: number;
  basicAnswered: number;
  /** 방금 끝난 단계의 성적 */
  correct: number;
  answered: number;
  remainingSec: number;
  nextItemSec: number;
  /**
   * 이번 세션에서 이미 돈 기초 보충 횟수. 호출자가 세어서 넘긴다.
   * 이 값이 없으면 같은 판정이 영원히 반복된다 — 세션이 끝나지 않는다.
   */
  remedialRounds?: number;
}

/**
 * basic 정답률 < 0.70  → applied로 넘어가지 않고 기초 보충 (세션당 최대 1회)
 * 보충하고도 정답률이 그대로면 → 오늘은 여기서 끝낸다. 억지로 통과시키지 않는다.
 * applied 정답률 ≥ 0.85 → advanced 문항 +1
 * advanced는 절대 강제하지 않는다. 시간이 모자라면 "내일 도전"으로 저장한다.
 */
export function ladderDecision(i: LadderInput): LadderAction {
  if (!i.nextPhase) {
    return { kind: 'finish', message: '오늘 분량 끝.' };
  }

  // 시간이 모자라면 무엇도 강제하지 않는다. 남은 건 "내일 도전"으로.
  if (i.remainingSec < i.nextItemSec) {
    return { kind: 'finish', message: '오늘 분량 끝. 남은 문항은 "내일 도전"에 저장했어요.' };
  }

  const next = PHASE_SPEC[i.nextPhase];

  // 기초 → 응용 관문. 기초 안(공통↔내 자료)에서는 중간 판정을 하지 않는다 —
  // 공통 문제 몇 개 틀렸다고 유인물 단계로 못 가면 오늘 배운 걸 못 본다.
  if (next.difficulty === 'applied' && i.basicAnswered >= GATE_MIN_SAMPLES) {
    const acc = i.basicCorrect / i.basicAnswered;
    if (acc < BASIC_GATE_ACCURACY) {
      const done = i.remedialRounds ?? 0;
      if (done < MAX_REMEDIAL_ROUNDS) {
        return {
          kind: 'remedial',
          round: done + 1,
          message:
            '기초에서 ' + josa(pct(acc), '이에요') + '. 응용으로 넘어가지 않고 틀린 것부터 다시 봅니다.',
        };
      }
      // 다시 봤는데도 그대로다. 한 번 더 돌리면 답의 위치를 외우게 된다 —
      // 정직한 출구는 "오늘은 여기까지"다. 틀린 문항은 내일 다시 나온다 (SPEC 6).
      return {
        kind: 'finish',
        message: '다시 봐도 기초가 ' + josa(pct(acc), '이에요') + '. 오늘은 여기까지 하고 내일 같은 데서 다시 시작해요.',
      };
    }
  }

  // 응용 → 심화. 잘했으면 한 문항 더 준다 (SPEC 1).
  if (next.difficulty === 'advanced') {
    const acc = i.answered > 0 ? i.correct / i.answered : 0;
    const extra = acc >= 0.85 ? 1 : 0;
    return {
      kind: 'advance',
      to: 'advanced',
      extraItems: extra,
      message: extra ? '응용 ' + pct(acc) + '. 심화를 한 문항 더 넣었어요.' : null,
    };
  }

  return { kind: 'advance', to: next.stage, extraItems: 0, message: null };
}

const pct = (v: number) => Math.round(v * 100) + '%';

const subjectKo = (s: SubjectKey) => SUBJECT_KO[s];

/** 개인 속도 계수 갱신. 한 번에 크게 움직이지 않는다. */
export function updateSpeedFactor(prev: number, samples: Array<{ elapsedSec: number; targetTimeSec: number }>): number {
  const usable = samples.filter((s) => s.targetTimeSec > 0 && s.elapsedSec > 0);
  if (usable.length < 5) return prev;
  const ratios = usable.map((s) => s.elapsedSec / s.targetTimeSec).sort((a, b) => a - b);
  const median = ratios[Math.floor(ratios.length / 2)];
  const next = prev * 0.7 + median * 0.3;
  return Math.round(Math.max(0.6, Math.min(1.8, next)) * 100) / 100;
}
