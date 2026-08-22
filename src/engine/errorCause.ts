/**
 * 오답 원인 자동 5분류 — SPEC 5
 *
 * 판정 근거는 세 가지다: 고른 오답의 distractorRule, 소요시간, 같은 성취기준의 이력.
 * 분류가 틀리면 처방도 틀리므로, 신호가 약할 때는 concept_gap으로 밀지 않고 careless로 둔다.
 */
import type { DistractorRule, ErrorCause, ItemFormat } from '../types';

export interface CauseSignals {
  format: ItemFormat;
  /** 아이가 고른 오답이 어떤 규칙으로 만들어졌는지. 안 고르고 넘겼으면 null */
  chosenRule: DistractorRule | null;
  /** mc_incorrect에서 "참 진술"을 골랐는가 — 발문을 거꾸로 읽었다는 뜻 */
  choseTrueStatement: boolean;
  elapsedSec: number;
  targetTimeSec: number;
  /** 미응답 또는 제한시간 초과 */
  timedOut: boolean;
  /** 같은 성취기준에서 최근 5회 중 틀린 횟수 */
  recentWrongOnStandard: number;
  /** 문장제·지문 동반 문항인가 */
  hasPassage: boolean;
  /** 같은 성취기준의 비문장제 문항은 맞혔는가 */
  correctOnPlainVariant: boolean;
}

const CALC_SLIP_RULES: DistractorRule[] = ['sign_error', 'off_by_one', 'reciprocal_error', 'order_error'];

export interface CauseVerdict {
  cause: ErrorCause;
  /** 0~1. 낮으면 리포트에서 단정하지 않는다 */
  confidence: number;
  /** 왜 이렇게 분류했는지 (검수·리포트에 그대로 노출) */
  reason: string;
  prescription: string;
}

const PRESCRIPTION: Record<ErrorCause, string> = {
  concept_gap: '개념카드부터 다시. 이 성취기준을 기초 단계로 되돌립니다.',
  calc_slip: '계산 드릴 5문항을 다음 세션에 추가합니다.',
  misread: '조건 밑줄 긋기 모드로 같은 유형을 다시 풉니다.',
  careless: '발문 강조 표시를 키고 같은 유형을 한 번 더 봅니다.',
  timeout: '이 유형의 목표시간 훈련을 넣습니다.',
};

export function classifyError(s: CauseSignals): CauseVerdict {
  const fast = s.elapsedSec < s.targetTimeSec * 0.5;
  const slow = s.elapsedSec > s.targetTimeSec * 1.5;

  // 1) timeout — 다른 어떤 신호보다 먼저다. 못 푼 것과 틀린 것은 다르다.
  if (s.timedOut) {
    return v('timeout', 0.95, '제한시간을 넘겼거나 답을 내지 못했습니다.');
  }

  // 2) calc_slip — 계산 실수 규칙을 골랐고 빨리 냈다
  if (s.chosenRule && CALC_SLIP_RULES.includes(s.chosenRule)) {
    return fast
      ? v('calc_slip', 0.9, '계산 실수형 오답(' + s.chosenRule + ')을 빠르게 골랐습니다.')
      : v('calc_slip', 0.65, '계산 실수형 오답을 골랐지만 시간이 오래 걸려 개념 흔들림도 의심됩니다.');
  }

  // 3) careless — mc_incorrect에서 참 진술을 골랐다. 발문을 거꾸로 읽은 것.
  if (s.format === 'mc_incorrect' && s.choseTrueStatement) {
    return v('careless', 0.85, '"옳지 않은 것"을 묻는데 옳은 진술을 골랐습니다.');
  }

  // 4) misread — 문장제에서만 틀린다. 개념은 아는데 문제를 잘못 읽는 것.
  if (s.hasPassage && s.correctOnPlainVariant) {
    return v('misread', 0.8, '같은 성취기준의 계산형은 맞혔는데 문장제에서만 틀렸습니다.');
  }

  // 5) concept_gap — 같은 성취기준에서 반복해 틀리고 시간도 오래 걸린다
  if (s.recentWrongOnStandard >= 2 && slow) {
    return v('concept_gap', 0.9, '같은 성취기준에서 최근 ' + s.recentWrongOnStandard + '회 오답, 소요시간도 깁니다.');
  }
  if (s.recentWrongOnStandard >= 3) {
    return v('concept_gap', 0.75, '같은 성취기준에서 최근 ' + s.recentWrongOnStandard + '회 반복 오답입니다.');
  }

  // 신호가 약하면 concept_gap으로 밀지 않는다. 개념을 안다고 봐주는 편이 처방이 싸다.
  if (fast) return v('careless', 0.6, '목표시간의 절반도 안 쓰고 답했습니다.');
  if (slow) return v('concept_gap', 0.55, '한 문항에 시간을 많이 썼습니다.');
  return v('careless', 0.4, '뚜렷한 신호가 없어 부주의로 분류했습니다.');
}

function v(cause: ErrorCause, confidence: number, reason: string): CauseVerdict {
  return { cause, confidence, reason, prescription: PRESCRIPTION[cause] };
}

/** 리포트 4번 항목: 원인 비율 */
export function causeMix(causes: ErrorCause[]): Array<{ cause: ErrorCause; ratio: number; count: number }> {
  const keys: ErrorCause[] = ['concept_gap', 'calc_slip', 'misread', 'careless', 'timeout'];
  const n = causes.length || 1;
  return keys
    .map((cause) => {
      const count = causes.filter((c) => c === cause).length;
      return { cause, count, ratio: Math.round((count / n) * 1000) / 1000 };
    })
    .sort((a, b) => b.count - a.count);
}
