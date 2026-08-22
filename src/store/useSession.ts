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
import { getSetting, setSetting } from '../db/client';
import {
  completeSession,
  conceptCardPool,
  createSession,
  getConceptCards,
  getItems,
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
}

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
  /** 단계별 정답/응답 수. 사다리 판정에 쓴다 */
  stageScore: { correct: number; answered: number };
  totals: { correct: number; answered: number; elapsedSec: number };
  ladderNote: string | null;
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
  feedback: null,
  stageScore: { correct: 0, answered: 0 },
  totals: { correct: 0, answered: 0, elapsedSec: 0 },
  ladderNote: null,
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

  next: () => {
    const s = get();
    const stage = s.stages[s.stageIndex];
    if (!stage) return;

    const lastOfStage = s.itemIndex >= stage.items.length - 1;
    if (!lastOfStage) {
      set({ itemIndex: s.itemIndex + 1, feedback: null, itemStartedAt: Date.now() });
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
        set({ stageIndex: s.stageIndex + 1, itemIndex: 0, feedback: null, stageScore: { correct: 0, answered: 0 }, itemStartedAt: Date.now() });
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
        feedback: null,
        stageScore: { correct: 0, answered: 0 },
        ladderNote: decision.message,
        itemStartedAt: Date.now(),
      });
      return;
    }

    set({
      stageIndex: s.stageIndex + 1,
      itemIndex: 0,
      feedback: null,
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
        : ['정답은 "' + answerText(item) + '"입니다.', typed ? '적은 답은 "' + typed + '"이었어요.' : ''];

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
    feedback: { correct, explanation: explanation.trim(), cause, causeConfidence, correctAnswerText: answerText(item) },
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

function findChoiceExplanation(item: Item, choiceId: string): string | null {
  // solutionSteps 에 선택지 순서대로 해설을 넣어 두었다 (ingest/pipeline.ts)
  const idx = item.choices?.findIndex((c) => c.id === choiceId) ?? -1;
  return idx >= 0 ? (item.solutionSteps[idx] ?? null) : null;
}
