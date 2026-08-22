/**
 * 세션 조립 — SPEC 1 (타임박스) · SPEC 2 (요일 로테이션)
 *
 * 문항 수는 고정값이 아니다. target_time_sec 합계로 채운다.
 * 세션은 끝이 있어야 한다 (CLAUDE.md 규칙 6). 오늘 분량이 끝나면 끝난 화면을 보여준다.
 *
 * 이 모듈은 DB를 모른다. 후보 목록을 받아 계획을 돌려주는 순수 함수다.
 */
import type { Difficulty, ItemFormat, SessionPlan, SessionStage, SubjectKey } from '../types';
import { isDueForExam, overdueDays, ymd } from './spacedRepetition';

/* ═══════════════ 타임박스 (SPEC 1) ═══════════════ */

export const STAGE_BUDGET: Record<'default' | 'math', Record<SessionStage, number>> = {
  // 국어 · 영어 · 사회 · 과학 — 900초
  default: { concept: 180, basic: 240, applied: 300, advanced: 180 },
  // 수학 — 1800초
  math: { concept: 300, basic: 480, applied: 600, advanced: 420 },
};

export const SUBJECT_BUDGET_SEC: Record<SubjectKey, number> = {
  korean: 900,
  english: 900,
  social: 900,
  science: 900,
  math: 1800,
};

export const budgetFor = (s: SubjectKey) => STAGE_BUDGET[s === 'math' ? 'math' : 'default'];

/** 단계별로 어떤 난이도의 문항을 꺼내는가 */
const STAGE_DIFFICULTY: Record<Exclude<SessionStage, 'concept'>, Difficulty> = {
  basic: 'basic',
  applied: 'applied',
  advanced: 'advanced',
};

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
      note: '시험 D-' + input.daysToExam + ' · 5과목 전량',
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
  /** 수학: verify_variant.py 통과 여부. false면 절대 출제하지 않는다 (CLAUDE.md 규칙 3) */
  verified: boolean;
}

export interface PoolConceptCard {
  id: string;
  subject: SubjectKey;
  standardCode: string | null;
  emphasisScore: number;
  createdAt: string;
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
}

export interface StagePlan {
  stage: SessionStage;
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
  shortfall: Array<{ stage: SessionStage; missingSec: number }>;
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

  const used = new Set<string>();
  const stages: StagePlan[] = [];

  /* ── concept: 개념카드 ── */
  const conceptBudget = Math.round(budgets.concept * speed);
  const cards = [...input.conceptCards]
    .filter((c) => c.subject === input.subject)
    .sort((a, b) => cardScore(b, today, input.masteryByStandard) - cardScore(a, today, input.masteryByStandard));
  // 카드 1장 = 30초로 잡는다 (5~7장 / 180초)
  const cardCount = Math.max(0, Math.floor(conceptBudget / 30));
  const conceptCardIds = cards.slice(0, cardCount).map((c) => c.id);
  stages.push({
    stage: 'concept',
    budgetSec: conceptBudget,
    estimatedSec: conceptCardIds.length * 30,
    itemIds: [],
    conceptCardIds,
  });
  if (conceptCardIds.length < Math.min(5, cardCount)) {
    shortfall.push({ stage: 'concept', missingSec: conceptBudget - conceptCardIds.length * 30 });
  }

  /* ── basic / applied / advanced ── */
  for (const stage of ['basic', 'applied', 'advanced'] as const) {
    const budgetSec = Math.round(budgets[stage] * speed);
    const wanted = STAGE_DIFFICULTY[stage];

    const candidates = pool
      .filter((i) => !used.has(i.id))
      .filter((i) => i.difficulty === wanted)
      .map((i) => ({
        item: i,
        score: itemScore(i, {
          today,
          daysToExam,
          mastery: input.masteryByStandard,
          formatBonus,
        }),
      }))
      .sort((a, b) => b.score - a.score);

    const picked = fillBudget(candidates, budgetSec, speed);
    picked.forEach((p) => used.add(p.id));

    const estimated = picked.reduce((a, i) => a + Math.round(i.targetTimeSec * speed), 0);
    stages.push({ stage, budgetSec, estimatedSec: estimated, itemIds: picked.map((i) => i.id) });

    if (estimated < budgetSec * 0.6) {
      shortfall.push({ stage, missingSec: budgetSec - estimated });
    }
  }

  if (shortfall.length) {
    notes.push(
      '문항이 부족한 단계: ' +
        shortfall.map((s) => s.stage).join(', ') +
        '. 유인물을 더 찍으면 다음 배치에서 채워집니다.',
    );
  }

  const plan: SessionPlan = {
    date: ymd(today),
    subject: input.subject,
    budgetSec: SUBJECT_BUDGET_SEC[input.subject],
    stages: stages.map((s) => ({
      stage: s.stage,
      budgetSec: s.budgetSec,
      itemIds: s.itemIds,
      conceptCardIds: s.conceptCardIds,
    })),
  };

  return { plan, stages, notes, shortfall };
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
  | { kind: 'remedial'; message: string }
  | { kind: 'offer_advanced'; message: string }
  | { kind: 'finish'; message: string };

export interface LadderInput {
  stage: SessionStage;
  correct: number;
  answered: number;
  remainingSec: number;
  /** advanced 단계에 남아 있는 문항의 평균 목표시간 */
  nextItemSec: number;
  hasAdvancedItems: boolean;
}

/**
 * basic 정답률 < 0.70  → applied로 넘어가지 않고 기초 보충
 * applied 정답률 ≥ 0.85 → advanced 문항 +1
 * advanced는 절대 강제하지 않는다. 시간이 모자라면 "내일 도전"으로 저장한다.
 */
export function ladderDecision(i: LadderInput): LadderAction {
  const acc = i.answered > 0 ? i.correct / i.answered : 0;

  if (i.stage === 'concept') {
    return { kind: 'advance', to: 'basic', extraItems: 0, message: null };
  }

  if (i.stage === 'basic') {
    if (acc < 0.7) {
      return {
        kind: 'remedial',
        message: '기초에서 ' + pct(acc) + '이에요. 응용으로 넘어가지 않고 같은 개념을 한 번 더 봅니다.',
      };
    }
    return { kind: 'advance', to: 'applied', extraItems: 0, message: null };
  }

  if (i.stage === 'applied') {
    if (!i.hasAdvancedItems) {
      return { kind: 'finish', message: '오늘 분량 끝. 심화 문항은 아직 만들어지지 않았어요.' };
    }
    if (i.remainingSec < i.nextItemSec) {
      return { kind: 'finish', message: '오늘 분량 끝. 심화는 "내일 도전"에 저장했어요.' };
    }
    const extra = acc >= 0.85 ? 1 : 0;
    return {
      kind: 'advance',
      to: 'advanced',
      extraItems: extra,
      message: extra ? '응용 ' + pct(acc) + '. 심화를 한 문항 더 넣었어요.' : null,
    };
  }

  // advanced
  if (i.remainingSec < i.nextItemSec) {
    return { kind: 'finish', message: '오늘 분량 끝. 남은 심화는 "내일 도전"에 저장했어요.' };
  }
  return { kind: 'offer_advanced', message: '한 문항 더 해볼까요? 그만해도 오늘 분량은 끝났어요.' };
}

const pct = (v: number) => Math.round(v * 100) + '%';

const SUBJECT_KO: Record<SubjectKey, string> = {
  korean: '국어',
  math: '수학',
  english: '영어',
  social: '사회',
  science: '과학',
};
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
