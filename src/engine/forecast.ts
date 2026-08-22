/**
 * 출제 예상 지도 — SPEC 7.2
 *
 *   P(unit) = 0.30 × 수업시수비중
 *           + 0.25 × 필기밀도
 *           + 0.25 × 강조점수
 *           + 0.20 × 기출빈도
 *
 * emphasisScore(형광펜·별표·"시험" 메모)가 없으면 이 앱의 예상문제는
 * 랜덤 출제와 다를 게 없다. 그래서 캡처 단계에서 이 값을 반드시 채운다.
 */
import type { SubjectKey, UnitForecast } from '../types';

export const FORECAST_WEIGHTS = {
  hoursWeight: 0.3,
  noteDensity: 0.25,
  emphasisScore: 0.25,
  pastExamFreq: 0.2,
} as const;

export interface ForecastInput {
  unitPath: string[];
  unitId: string;
  subject: SubjectKey;
  /** 주당 수업 시수 (학교알리미 또는 시간표 캡처) */
  weeklyHours: number;
  /** 이 단원에 대한 필기 페이지 수 */
  notePages: number;
  /** 캡처에서 검출된 강조 표시 개수 */
  emphasisHits: number;
  /** 실제 시험지 분석에서 나온 단원 비중. 자료 없으면 0 */
  pastExamFreq: number;
  mastery: number; // 0~100
}

export function computeForecast(inputs: ForecastInput[]): Array<UnitForecast & { unitId: string }> {
  const maxHours = Math.max(...inputs.map((i) => i.weeklyHours), 1);
  const maxPages = Math.max(...inputs.map((i) => i.notePages), 1);
  const maxEmph = Math.max(...inputs.map((i) => i.emphasisHits), 1);

  return inputs
    .map((i) => {
      const hoursWeight = i.weeklyHours / maxHours;
      const noteDensity = i.notePages / maxPages;
      const emphasisScore = i.emphasisHits / maxEmph;
      const pastExamFreq = clamp01(i.pastExamFreq);

      const probability = round3(
        FORECAST_WEIGHTS.hoursWeight * hoursWeight +
          FORECAST_WEIGHTS.noteDensity * noteDensity +
          FORECAST_WEIGHTS.emphasisScore * emphasisScore +
          FORECAST_WEIGHTS.pastExamFreq * pastExamFreq,
      );

      return {
        unitId: i.unitId,
        unitPath: i.unitPath,
        subject: i.subject,
        hoursWeight: round3(hoursWeight),
        noteDensity: round3(noteDensity),
        emphasisScore: round3(emphasisScore),
        pastExamFreq: round3(pastExamFreq),
        probability,
        mastery: i.mastery,
      };
    })
    .sort((a, b) => b.probability - a.probability);
}

/**
 * 이 화면의 전부: 확률 높고 숙달도 낮은 단원이 빨갛게 튀어나오는 것.
 * risk 가 클수록 지금 당장 공부해야 하는 단원이다.
 */
export function riskScore(f: Pick<UnitForecast, 'probability' | 'mastery'>): number {
  return round3(f.probability * (1 - f.mastery / 100));
}

export function topRisk<T extends Pick<UnitForecast, 'probability' | 'mastery'>>(list: T[], n = 3): T[] {
  return [...list].sort((a, b) => riskScore(b) - riskScore(a)).slice(0, n);
}

/**
 * 기출 자료가 하나도 없을 때의 경고 문구.
 * 예상문제라고 부르면서 근거가 없으면 그건 그냥 랜덤이다. 그 사실을 숨기지 않는다.
 */
export function forecastCaveat(list: UnitForecast[]): string | null {
  const noPast = list.every((f) => f.pastExamFreq === 0);
  const noEmphasis = list.every((f) => f.emphasisScore === 0);
  if (noPast && noEmphasis) {
    return '기출·강조 자료가 없어 수업 시수와 필기량만으로 계산한 값입니다. 예상 근거가 약합니다.';
  }
  if (noPast) return '기출 자료가 없어 4개 항 중 3개로만 계산했습니다.';
  if (noEmphasis) return '형광펜·별표가 검출되지 않아 강조 항이 비어 있습니다.';
  return null;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round3 = (v: number) => Math.round(v * 1000) / 1000;
