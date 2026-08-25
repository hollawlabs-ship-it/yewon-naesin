/**
 * 학습 세션 진행 상태.
 *
 * 세션은 끝이 있어야 한다 (CLAUDE.md 규칙 6). 남은 문항이 항상 보이고,
 * 오늘 분량이 끝나면 끝난 화면으로 간다. 무한 목록을 만들지 않는다.
 */
import { create } from 'zustand';
import type { ConceptCard, ErrorCause, Item, SessionPhase, SessionStage, SubjectKey } from '../types';
import { buildSession, ladderDecision, PHASE_SPEC, updateSpeedFactor, type BuiltSession } from '../engine/sessionBuilder';
import { computeProgress } from '../engine/progression';
import { classifyError } from '../engine/errorCause';
import { gradeBlank } from '../engine/blanks';
import { scoreStandard } from '../engine/mastery';
import { ymd } from '../engine/spacedRepetition';
import { josaOnly } from '../engine/josa';
import { getSetting, setSetting } from '../db/client';
import { explain, type Explanation } from '../ai/explain';
import {
  completeSession,
  conceptCardPool,
  createSession,
  getConceptCards,
  getItems,
  groundingSentences,
  itemPool,
  masteryMap,
  progressAttempts,
  recentAttemptsOnStandard,
  recordAttempt,
  upsertMastery,
} from '../db/repo';

export interface StageRun {
  phase: SessionPhase;
  stage: SessionStage;
  label: string;
  items: Item[];
  cards: Array<Pick<ConceptCard, 'id' | 'text'>>;
  budgetSec: number;
}

export interface AnswerFeedback {
  correct: boolean;
  /** 사과하지 않는다. 어디가 왜 틀렸는지만 (SPEC 9) */
  explanation: string;
  cause: ErrorCause | null;
  /** 0~1. 낮으면 화면에서 원인을 단정해 보여주지 않는다 */
  causeConfidence: number;
  correctAnswerText: string;
  /** 아이가 실제로 쓴 것. AI 해설이 "왜 내 답이 아닌지"에 답하려면 이게 필요하다 */
  givenText: string;
  /**
   * 미리 만들어 둔 풀이. 수학 계산 문항은 SymPy 가 만든 계산 과정이 여기 들어 있다.
   *
   * 정답만 알려주면 아이는 왜 그렇게 되는지 모른다. DB 에는 들어 있는데 화면이
   * 안 쓰고 있었다 — 계산 문제를 냈으면서 계산은 안 보여주고 있었던 셈이다.
   */
  steps: string[];
}

/** AI 해설의 상태. 세션을 막지 않고 뒤에서 들어온다 (규칙 5) */
export type DeepState =
  | { kind: 'idle' }       // 아직 안 눌렀다
  | { kind: 'loading' }
  | { kind: 'ready'; value: Explanation }
  | { kind: 'unavailable' }; // 키가 없거나 실패했다. 조용히 없던 일이 된다

interface SessionState {
  loading: boolean;
  sessionId: string | null;
  subject: SubjectKey | null;
  built: BuiltSession | null;
  stages: StageRun[];
  stageIndex: number;
  itemIndex: number;
  /** 이번 세션에 남은 시간(초). 0이 되면 남은 것은 "내일 도전"으로 넘긴다 */
  remainingSec: number;
  startedAt: number;
  itemStartedAt: number;
  feedback: AnswerFeedback | null;
  /** "왜 내 답이 아닌지" — 눌렀을 때만 부른다 */
  deep: DeepState;
  /** 단계별 정답/응답 수. 사다리 판정에 쓴다 */
  stageScore: { correct: number; answered: number };
  totals: { correct: number; answered: number; elapsedSec: number };
  ladderNote: string | null;
  /** 이번 세션에서 돈 기초 보충 횟수. 사다리 판정이 이걸 봐야 세션이 끝난다 (규칙 6) */
  remedialRounds: number;
  finished: boolean;
  deferredItemIds: string[];
  causeCounts: Record<ErrorCause, number>;
  /** 이번 세션에서 맞힌 문항. 기초 보충 세트를 만들 때 제외한다 */
  correctItemIds: string[];
  /** 이번 세션에서 답한 문항 (맞든 틀리든). 기초 관문 판정에 쓴다 */
  answeredItemIds: string[];
  /** 실제 풀이 속도. 개인 속도 계수 보정에 쓴다 */
  paceSamples: Array<{ elapsedSec: number; targetTimeSec: number }>;

  start: (subject: SubjectKey, opts?: { clinicOnly?: boolean; daysToExam?: number | null }) => Promise<void>;
  submitBlank: (input: string) => Promise<void>;
  submitChoice: (choiceId: string) => Promise<void>;
  skip: () => Promise<void>;
  /** "왜 내 답이 아닌지" 를 눌렀을 때. 실패해도 세션은 계속 돈다 */
  askDeep: () => Promise<void>;
  next: () => void;
  finish: () => Promise<void>;
  reset: () => void;
}

const EMPTY = {
  loading: false,
  sessionId: null,
  subject: null,
  built: null,
  stages: [] as StageRun[],
  stageIndex: 0,
  itemIndex: 0,
  remainingSec: 0,
  startedAt: 0,
  itemStartedAt: 0,
  feedback: null, deep: { kind: 'idle' } as DeepState,
  stageScore: { correct: 0, answered: 0 },
  totals: { correct: 0, answered: 0, elapsedSec: 0 },
  ladderNote: null,
  remedialRounds: 0,
  finished: false,
  deferredItemIds: [] as string[],
  causeCounts: {} as Record<ErrorCause, number>,
  correctItemIds: [] as string[],
  answeredItemIds: [] as string[],
  paceSamples: [] as Array<{ elapsedSec: number; targetTimeSec: number }>,
};

export const useSession = create<SessionState>((set, get) => ({
  ...EMPTY,

  start: async (subject, opts) => {
    set({ ...EMPTY, loading: true, subject });

    const now = new Date();
    const [items, cards, mastery, attempts] = await Promise.all([
      itemPool(subject),
      conceptCardPool(subject),
      masteryMap(),
      progressAttempts(subject),
    ]);
    const speedFactor = Number(await getSetting('speed_factor', '1.0')) || 1;

    const progress = computeProgress(
      attempts.map((a) => ({ difficulty: a.difficulty, correct: a.correct === 1, answeredAt: a.answered_at })),
    );

    const built = buildSession({
      date: now,
      subject,
      items,
      conceptCards: cards,
      speedFactor,
      daysToExam: opts?.daysToExam ?? null,
      masteryByStandard: mastery,
      clinicOnly: opts?.clinicOnly,
      // 시험대비 모드에서는 잠금을 풀고 범위 전체를 돈다 (SPEC 7)
      progress: (opts?.daysToExam ?? 99) <= 21 ? undefined : progress,
    });

    const stages: StageRun[] = [];
    for (const s of built.stages) {
      const stageItems = await getItems(s.itemIds);
      const stageCards = s.conceptCardIds?.length
        ? (await getConceptCards(s.conceptCardIds)).map((c) => ({ id: c.id, text: c.text }))
        : [];
      if (!stageItems.length && !stageCards.length) continue; // 빈 단계는 보여주지 않는다
      stages.push({
        phase: s.phase,
        stage: s.stage,
        label: s.label,
        items: stageItems,
        cards: stageCards,
        budgetSec: s.budgetSec,
      });
    }

    if (!stages.length) {
      set({ loading: false, built, stages: [], finished: true });
      return;
    }

    const sessionId = await createSession({
      date: ymd(now),
      subject,
      budgetSec: built.plan.budgetSec,
      plan: built.plan,
      examMode: (opts?.daysToExam ?? 99) <= 21,
    });

    set({
      loading: false,
      sessionId,
      built,
      stages,
      remainingSec: built.plan.budgetSec,
      startedAt: Date.now(),
      itemStartedAt: Date.now(),
    });
  },

  submitBlank: async (input) => {
    const s = get();
    const item = currentItem(s);
    if (!item || s.feedback) return;
    const correct = gradeBlank(input, item.answer);
    await grade(set, get, item, correct, null, input);
  },

  submitChoice: async (choiceId) => {
    const s = get();
    const item = currentItem(s);
    if (!item || s.feedback) return;
    await grade(set, get, item, choiceId === item.answer, choiceId, null);
  },

  skip: async () => {
    const s = get();
    const item = currentItem(s);
    if (!item || s.feedback) return;
    await grade(set, get, item, false, null, null, true);
  },

  /**
   * 아이가 "왜 내 답이 아닌지"를 눌렀을 때만 부른다.
   *
   * 자동으로 부르지 않는 이유 둘. 맞힌 문항까지 매번 부르면 돈이 새고,
   * 무엇보다 아이가 안 읽는다. 궁금할 때 누르는 게 읽히는 해설이다.
   */
  askDeep: async () => {
    const s = get();
    const item = currentItem(s);
    if (!item || !s.feedback || s.deep.kind !== 'idle') return;

    set({ deep: { kind: 'loading' } });

    const grounding = await groundingSentences(item.subject, item.unitId);
    const value = await explain({
      item,
      given: s.feedback.givenText,
      correct: s.feedback.correct,
      // 신호가 약한 추정은 넘기지 않는다. 틀린 원인을 단정해 주면 해설도 그쪽으로 끌려간다.
      cause: s.feedback.causeConfidence >= 0.6 ? s.feedback.cause : null,
      groundedIn: grounding,
    });

    // 중간에 다음 문항으로 넘어갔으면 늦게 온 결과를 버린다
    const now = get();
    if (now.deep.kind !== 'loading' || currentItem(now)?.id !== item.id) return;

    set({ deep: value ? { kind: 'ready', value } : { kind: 'unavailable' } });
  },

  next: () => {
    const s = get();
    const stage = s.stages[s.stageIndex];
    if (!stage) return;

    const lastOfStage = s.itemIndex >= stage.items.length - 1;
    if (!lastOfStage) {
      set({ itemIndex: s.itemIndex + 1, feedback: null, deep: { kind: 'idle' } as DeepState, itemStartedAt: Date.now() });
      return;
    }

    // 단계 끝 — 사다리 판정 (SPEC 1)
    const nextStage = s.stages[s.stageIndex + 1];

    // 기초 누적 성적. 공통·내 자료를 합쳐서 본다 — 기초 안에서는 중간에 막지 않는다.
    const basicRun = s.stages
      .slice(0, s.stageIndex + 1)
      .filter((x) => PHASE_SPEC[x.phase].difficulty === 'basic' && x.items.length);
    const basicIds = new Set(basicRun.flatMap((x) => x.items.map((i) => i.id)));
    const basicAnswered = [...basicIds].filter((id) => s.answeredItemIds.includes(id)).length;
    const basicCorrect = [...basicIds].filter((id) => s.correctItemIds.includes(id)).length;

    const decision = ladderDecision({
      phase: stage.phase,
      nextPhase: nextStage?.phase ?? null,
      basicCorrect,
      basicAnswered,
      correct: s.stageScore.correct,
      answered: s.stageScore.answered,
      remainingSec: s.remainingSec,
      nextItemSec: nextStage?.items[0]?.targetTimeSec ?? 0,
      // 몇 번 다시 봤는지 알려주지 않으면 같은 판정이 계속 나온다 (규칙 6)
      remedialRounds: s.remedialRounds,
    });

    if (decision.kind === 'finish' || !nextStage) {
      const deferred = s.stages
        .slice(s.stageIndex + 1)
        .flatMap((x) => x.items.map((i) => i.id));
      set({ finished: true, ladderNote: decision.kind === 'finish' ? decision.message : null, deferredItemIds: deferred });
      return;
    }

    if (decision.kind === 'remedial') {
      // 응용으로 넘기지 않고 기초를 다시 돈다. 틀린 문항만 골라 재편성한다.
      const wrongAgain = stage.items.filter((i) => !s.correctItemIds.includes(i.id));
      if (!wrongAgain.length) {
        // 정답률은 낮은데 다시 볼 문항이 없다 — 넘긴 문항뿐이었다는 뜻이다
        set({ stageIndex: s.stageIndex + 1, itemIndex: 0, feedback: null, deep: { kind: 'idle' } as DeepState, stageScore: { correct: 0, answered: 0 }, itemStartedAt: Date.now() });
        return;
      }
      set({
        stages: [
          ...s.stages.slice(0, s.stageIndex + 1),
          { phase: 'mine_basic' as const, stage: 'basic' as const, label: '다시 보기', items: wrongAgain, cards: [], budgetSec: 180 },
          ...s.stages.slice(s.stageIndex + 1),
        ],
        stageIndex: s.stageIndex + 1,
        itemIndex: 0,
        feedback: null, deep: { kind: 'idle' } as DeepState,
        stageScore: { correct: 0, answered: 0 },
        ladderNote: decision.message,
        remedialRounds: decision.round,
        itemStartedAt: Date.now(),
      });
      return;
    }

    set({
      stageIndex: s.stageIndex + 1,
      itemIndex: 0,
      feedback: null, deep: { kind: 'idle' } as DeepState,
      stageScore: { correct: 0, answered: 0 },
      ladderNote: decision.kind === 'advance' ? decision.message : null,
      itemStartedAt: Date.now(),
    });
  },

  finish: async () => {
    const s = get();
    if (s.sessionId) await completeSession(s.sessionId);

    // 개인 속도 계수 갱신. 다음 세션의 문항 수가 여기에 맞춰진다.
    //
    // 실제 소요시간(paceSamples)을 쓴다. 목표시간을 그대로 넣으면 비율이 늘 1이라
    // 계수가 영원히 움직이지 않는다 — 저장은 되는데 아무 일도 안 하는 상태가 된다.
    // 이전 값에서 이어서 보정해야 한 세션의 컨디션에 계수가 휘둘리지 않는다.
    const prev = Number(await getSetting('speed_factor', '1.0')) || 1;
    const next = updateSpeedFactor(prev, s.paceSamples);
    if (next !== prev) await setSetting('speed_factor', String(next));

    set({ finished: true });
  },

  reset: () => set({ ...EMPTY }),
}));

/* ─────────────────── 내부 ─────────────────── */

function currentItem(s: SessionState): Item | null {
  return s.stages[s.stageIndex]?.items[s.itemIndex] ?? null;
}

async function grade(
  set: (p: Partial<SessionState>) => void,
  get: () => SessionState,
  item: Item,
  correct: boolean,
  chosenChoiceId: string | null,
  typed: string | null,
  timedOut = false,
) {
  const s = get();
  const elapsedSec = Math.max(1, Math.round((Date.now() - s.itemStartedAt) / 1000));

  let cause: ErrorCause | null = null;
  let causeConfidence = 0;
  let explanation = correct ? '맞았어요.' : '';

  if (!correct) {
    const chosen = item.choices?.find((c) => c.id === chosenChoiceId);
    const answerChoice = item.choices?.find((c) => c.id === item.answer);
    const recent = item.standardCode ? await recentAttemptsOnStandard(item.standardCode, 5) : [];

    const verdict = classifyError({
      format: item.format,
      chosenRule: chosen?.distractorRule ?? null,
      choseTrueStatement: item.format === 'mc_incorrect' && !!chosen?.sourceSpan,
      elapsedSec,
      targetTimeSec: item.targetTimeSec,
      timedOut,
      recentWrongOnStandard: recent.filter((a) => !a.correct).length,
      hasPassage: item.stem.length > 120,
      correctOnPlainVariant: recent.some((a) => a.correct),
    });
    cause = verdict.cause;
    causeConfidence = verdict.confidence;

    // 문장을 이어 붙일 때 마침표를 빠뜨리면 "적은 답: 퇴적암 발문 강조 표시를 키고…" 처럼
    // 두 문장이 한 문장으로 읽힌다. 아이가 가장 자주 보는 화면이라 여기서 뭉개지면 안 된다.
    const parts = timedOut
      ? ['넘긴 문항이에요.', '정답은 "' + answerText(item) + '"입니다.']
      : chosen
        ? [findChoiceExplanation(item, chosen.id) ?? '정답은 "' + answerText(item) + '"입니다.']
        : [
            '정답은 "' + answerText(item) + '"입니다.',
            // "5"이었어요 처럼 받침을 무시하면 아이가 가장 자주 보는 문장이 어색해진다
            typed ? '적은 답은 "' + typed + '"' + josaOnly(typed, '이었') + '어요.' : '',
          ];

    explanation = [...parts, verdict.prescription]
      .map((p) => p.trim())
      .filter(Boolean)
      .join(' ');
  }

  await recordAttempt({
    sessionId: s.sessionId,
    itemId: item.id,
    correct,
    chosenChoiceId,
    elapsedSec,
    cause,
  });

  // 숙달도 즉시 갱신 — 다음 문항 선별에 바로 반영된다
  if (item.standardCode) {
    const attempts = await recentAttemptsOnStandard(item.standardCode, 10);
    await upsertMastery([
      {
        standardCode: item.standardCode,
        subject: item.subject,
        score: scoreStandard(attempts),
        attempts: attempts.length,
      },
    ]);
  }

  const causeCounts = { ...s.causeCounts };
  if (cause) causeCounts[cause] = (causeCounts[cause] ?? 0) + 1;

  set({
    correctItemIds: correct ? [...s.correctItemIds, item.id] : s.correctItemIds,
    answeredItemIds: [...s.answeredItemIds, item.id],
    paceSamples: timedOut ? s.paceSamples : [...s.paceSamples, { elapsedSec, targetTimeSec: item.targetTimeSec }],
    feedback: {
      correct,
      explanation: explanation.trim(),
      cause,
      causeConfidence,
      correctAnswerText: answerText(item),
      givenText: chosenChoiceId
        ? (item.choices?.find((c) => c.id === chosenChoiceId)?.text ?? chosenChoiceId)
        : (typed ?? ''),
      steps: item.solutionSteps.filter((s) => s.trim()),
    },
    stageScore: { correct: s.stageScore.correct + (correct ? 1 : 0), answered: s.stageScore.answered + 1 },
    totals: {
      correct: s.totals.correct + (correct ? 1 : 0),
      answered: s.totals.answered + 1,
      elapsedSec: s.totals.elapsedSec + elapsedSec,
    },
    remainingSec: Math.max(0, s.remainingSec - elapsedSec),
    causeCounts,
  });
}

function answerText(item: Item): string {
  if (!item.choices) return item.answer;
  return item.choices.find((c) => c.id === item.answer)?.text ?? item.answer;
}

/**
 * 그 선택지를 고른 아이에게 보여줄 해설.
 *
 * 해설은 선택지에 붙어 있다 (`Choice.explanation`). 전에는 `solutionSteps[index]` 로
 * 위치를 맞췄는데, 그 규약을 지키는 건 파이프라인이 만든 문항뿐이라
 * 선생님이 쓴 문항에서는 엉뚱한 해설이 떴다.
 *
 * 선택지에 해설이 없으면 **없다고 말한다.** 일반 풀이를 그 선택지의 해설인 척
 * 돌려주면, 아이가 자기 답이 왜 틀렸는지 설명받았다고 착각한다.
 */
function findChoiceExplanation(item: Item, choiceId: string): string | null {
  return item.choices?.find((c) => c.id === choiceId)?.explanation ?? null;
}
