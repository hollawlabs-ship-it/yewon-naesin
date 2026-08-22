/**
 * 간격 반복 — SPEC 6
 *
 * 틀린 문항은 폐기하지 않는다. 1일 → 3일 → 7일 → 16일 → 35일.
 * 정답이면 다음 단계, 오답이면 1일로 리셋.
 * 시험 D-7 이내에는 미숙달 항목 전부를 스케줄로 끌어온다.
 */

export const REVIEW_INTERVALS = [1, 3, 7, 16, 35] as const;

/** 마지막 단계까지 통과하면 숙달로 본다. 그래도 시험 전에는 다시 끌어온다. */
export const MASTERED_STAGE = REVIEW_INTERVALS.length;

export interface ReviewState {
  reviewStage: number; // 0 ~ MASTERED_STAGE
  nextDue: string | null; // YYYY-MM-DD
}

export function nextReview(prev: ReviewState, correct: boolean, today: Date = new Date()): ReviewState {
  const stage = correct ? Math.min(prev.reviewStage + 1, MASTERED_STAGE) : 0;
  const days = REVIEW_INTERVALS[Math.min(stage, REVIEW_INTERVALS.length - 1)];
  return { reviewStage: stage, nextDue: addDays(today, correct ? days : REVIEW_INTERVALS[0]) };
}

/** 오늘 풀어야 하는가 */
export function isDue(state: ReviewState, today: Date = new Date()): boolean {
  if (!state.nextDue) return true; // 한 번도 안 푼 문항
  return state.nextDue <= ymd(today);
}

/**
 * 시험 D-7 이내면 간격을 무시하고 미숙달 항목을 전부 끌어온다.
 * "다음 주에 보자"가 시험 후가 되면 안 된다.
 */
export function isDueForExam(
  state: ReviewState,
  daysToExam: number | null,
  today: Date = new Date(),
): boolean {
  if (daysToExam !== null && daysToExam <= 7 && state.reviewStage < MASTERED_STAGE) return true;
  return isDue(state, today);
}

/** 밀린 정도. 세션 빌더가 오래 밀린 것부터 꺼낸다. */
export function overdueDays(state: ReviewState, today: Date = new Date()): number {
  if (!state.nextDue) return 0;
  return Math.max(0, diffDays(state.nextDue, ymd(today)));
}

export function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

/**
 * 저장용 시각. **로컬 시간** ISO 문자열이며 Z를 붙이지 않는다.
 *
 * `toISOString()`(UTC)을 쓰면 안 된다. 한국은 UTC+9라서 자정~오전 9시 사이에 찍은 캡처가
 * UTC로는 "어제"가 되고, `substr(captured_at,1,10) = ymd(today)` 조회에서 통째로 사라진다.
 * 홈 화면의 "오늘 찍은 자료"가 0으로 나오고, 오늘 찍은 과목을 로테이션 앞으로
 * 끌어오는 것도 동작하지 않는다. 앱의 핵심 약속이 조용히 깨지는 자리다.
 *
 * 1인 1기기 앱이라 로컬 시간이 곧 아이의 하루다. 저장도 조회도 로컬로 통일한다.
 */
export function nowIso(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    ymd(d) +
    'T' +
    p(d.getHours()) +
    ':' +
    p(d.getMinutes()) +
    ':' +
    p(d.getSeconds()) +
    '.' +
    String(d.getMilliseconds()).padStart(3, '0')
  );
}

export function addDays(d: Date, n: number): string {
  const c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return ymd(c);
}

export function diffDays(from: string, to: string): number {
  const a = Date.parse(from + 'T00:00:00');
  const b = Date.parse(to + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}
