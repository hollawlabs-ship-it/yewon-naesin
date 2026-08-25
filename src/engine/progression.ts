/**
 * 단계 진행 — 기초 → 응용 → 심화 (SPEC 1.5)
 *
 * 아래 단계를 통과해야 위 단계가 열린다. 통과 기준은 두 가지를 같이 본다.
 *
 *   1) 충분히 풀었는가 (표본)
 *   2) 충분히 맞혔는가 (정확도)
 *
 * 둘 중 하나만 보면 안 된다. 세 문항 맞히고 응용으로 올라가면 거기서 무너지고,
 * 정확도만 보면 한 번도 안 틀린 채 두 문항 푼 아이가 심화로 간다.
 *
 * 이 모듈은 DB를 모른다. 응답 목록을 받아 판정만 한다.
 */
import type { Difficulty } from '../types';
import { josa } from './josa';

/**
 * 해금 기준. 교육적 판단이라 정답이 없다 — 2주 관측 후 조정할 값이다.
 * 지금은 "한 단원 분량을 대체로 맞힌다" 정도를 목표로 잡았다.
 */
export const UNLOCK = {
  applied: { minAnswered: 20, minAccuracy: 0.8 },
  advanced: { minAnswered: 15, minAccuracy: 0.8 },
} as const;

/** 판정에 쓰는 최근 응답 수. 오래 전 성적으로 계속 열려 있으면 안 된다. */
export const PROGRESS_WINDOW = 40;

export interface LevelStat {
  answered: number;
  correct: number;
  accuracy: number;
  /** 다음 단계를 열기에 충분한가 */
  cleared: boolean;
  /** 기준까지 몇 문항 더 필요한가 (정확도가 미달이면 0이 아니라 null) */
  remaining: number | null;
}

export interface SubjectProgress {
  /** 지금 열려 있는 가장 높은 단계 */
  level: Difficulty;
  basic: LevelStat;
  applied: LevelStat;
  appliedUnlocked: boolean;
  advancedUnlocked: boolean;
  /** 화면에 그대로 쓸 한 줄. 다음에 뭘 해야 열리는지 말한다 */
  nextStepLabel: string;
}

export interface ProgressAttempt {
  difficulty: Difficulty;
  correct: boolean;
  /** 최신이 뒤로 오도록 정렬된 상태를 가정한다 */
  answeredAt: string;
}

function statFor(
  attempts: ProgressAttempt[],
  difficulty: Difficulty,
  gate: { minAnswered: number; minAccuracy: number },
): LevelStat {
  const rows = attempts.filter((a) => a.difficulty === difficulty).slice(-PROGRESS_WINDOW);
  const answered = rows.length;
  const correct = rows.filter((a) => a.correct).length;
  const accuracy = answered ? correct / answered : 0;
  const enough = answered >= gate.minAnswered;
  const accurate = accuracy >= gate.minAccuracy;

  return {
    answered,
    correct,
    accuracy: Math.round(accuracy * 100) / 100,
    cleared: enough && accurate,
    remaining: enough ? null : gate.minAnswered - answered,
  };
}

export function computeProgress(attempts: ProgressAttempt[]): SubjectProgress {
  const sorted = [...attempts].sort((a, b) => (a.answeredAt < b.answeredAt ? -1 : 1));

  const basic = statFor(sorted, 'basic', UNLOCK.applied);
  const applied = statFor(sorted, 'applied', UNLOCK.advanced);

  const appliedUnlocked = basic.cleared;
  const advancedUnlocked = appliedUnlocked && applied.cleared;
  const level: Difficulty = advancedUnlocked ? 'advanced' : appliedUnlocked ? 'applied' : 'basic';

  return {
    level,
    basic,
    applied,
    appliedUnlocked,
    advancedUnlocked,
    nextStepLabel: nextStep(basic, applied, appliedUnlocked, advancedUnlocked),
  };
}

/** "몇 개 더 풀면 열린다"를 말해 준다. 잠겨 있다는 사실만 보여주면 답답하다. */
function nextStep(
  basic: LevelStat,
  applied: LevelStat,
  appliedUnlocked: boolean,
  advancedUnlocked: boolean,
): string {
  if (advancedUnlocked) return '심화까지 열렸어요.';

  if (!appliedUnlocked) {
    if (basic.answered === 0) return '기초부터 시작해요.';
    if (basic.remaining !== null) return '기초 ' + basic.remaining + '문항 더 풀면 응용이 열려요.';
    return (
      '기초 정답률 ' +
      pct(basic.accuracy) +
      ' — ' +
      josa(pct(UNLOCK.applied.minAccuracy), '이') +
      ' 되면 응용이 열려요.'
    );
  }

  if (applied.answered === 0) return '응용이 열렸어요.';
  if (applied.remaining !== null) return '응용 ' + applied.remaining + '문항 더 풀면 심화가 열려요.';
  return (
    '응용 정답률 ' +
    pct(applied.accuracy) +
    ' — ' +
    josa(pct(UNLOCK.advanced.minAccuracy), '이') +
    ' 되면 심화가 열려요.'
  );
}

const pct = (v: number) => Math.round(v * 100) + '%';

/** 홈 화면의 진행 막대. 지금 단계 안에서 얼마나 왔는지 0~1 */
export function progressRatio(p: SubjectProgress): number {
  if (p.advancedUnlocked) return 1;

  const stat = p.appliedUnlocked ? p.applied : p.basic;
  const gate = p.appliedUnlocked ? UNLOCK.advanced : UNLOCK.applied;

  // 표본과 정확도 중 덜 채워진 쪽을 보여준다. 둘 다 채워야 열리니까.
  const bySample = Math.min(1, stat.answered / gate.minAnswered);
  const byAccuracy = Math.min(1, stat.accuracy / gate.minAccuracy);
  return Math.round(Math.min(bySample, byAccuracy) * 100) / 100;
}
