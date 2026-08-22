/**
 * 성취기준별 숙달도.
 *
 * 규칙: 최근 5회에 가중치를 주고, 마지막 응답 이후 지난 시간만큼 감쇠시킨다.
 * 한 달 전에 맞힌 것을 오늘도 안다고 보면 시험 직전에 배신당한다.
 */
import type { Attempt, Mastery, SubjectKey } from '../types';
import { diffDays, nowIso, ymd } from './spacedRepetition';

/** 최근 5회 가중치. 최신이 가장 무겁다 */
const RECENT_WEIGHTS = [0.35, 0.25, 0.18, 0.13, 0.09];

/** 14일이 지나면 점수의 절반이 날아간다 */
const HALF_LIFE_DAYS = 14;

export function scoreStandard(
  attempts: Array<Pick<Attempt, 'correct' | 'answeredAt' | 'elapsedSec'>>,
  today: Date = new Date(),
): number {
  if (!attempts.length) return 0;

  const recent = [...attempts]
    .sort((a, b) => (a.answeredAt < b.answeredAt ? 1 : -1))
    .slice(0, RECENT_WEIGHTS.length);

  let num = 0;
  let den = 0;
  recent.forEach((a, i) => {
    const w = RECENT_WEIGHTS[i];
    num += w * (a.correct ? 1 : 0);
    den += w;
  });
  const raw = den > 0 ? num / den : 0;

  const lastDay = recent[0].answeredAt.slice(0, 10);
  const elapsed = Math.max(0, diffDays(lastDay, ymd(today)));
  const decay = Math.pow(0.5, elapsed / HALF_LIFE_DAYS);

  // 응답 수가 적으면 점수를 다 주지 않는다. 1번 맞히고 100점은 거짓이다.
  const confidence = Math.min(1, attempts.length / 3);

  return Math.round(raw * decay * confidence * 100);
}

export function rebuildMastery(
  rows: Array<{ standardCode: string; subject: SubjectKey; attempts: Array<Pick<Attempt, 'correct' | 'answeredAt' | 'elapsedSec'>> }>,
  today: Date = new Date(),
): Mastery[] {
  return rows.map((r) => ({
    standardCode: r.standardCode,
    subject: r.subject,
    score: scoreStandard(r.attempts, today),
    attempts: r.attempts.length,
    updatedAt: nowIso(),
  }));
}

/** 과목 숙달도 = 그 과목 성취기준 점수의 평균. 응답이 없는 성취기준은 0으로 센다. */
export function subjectScore(mastery: Mastery[], subject: SubjectKey, standardCount?: number): number {
  const rows = mastery.filter((m) => m.subject === subject);
  const n = Math.max(rows.length, standardCount ?? rows.length, 1);
  const sum = rows.reduce((a, b) => a + b.score, 0);
  return Math.round(sum / n);
}

/** 리포트 5번 항목: 이번 주 취약 성취기준 Top N */
export function weakest(mastery: Mastery[], n = 3, minAttempts = 2): Mastery[] {
  return mastery
    .filter((m) => m.attempts >= minAttempts)
    .sort((a, b) => a.score - b.score)
    .slice(0, n);
}
