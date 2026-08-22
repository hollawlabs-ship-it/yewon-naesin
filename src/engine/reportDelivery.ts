/**
 * 학부모 자동 리포트 — SPEC 11장
 *
 * 중요: 카카오는 "서비스 → 사용자" 발송을 지원하지 않는다.
 * 자동 발송이 가능한 카카오 경로는 "나에게 보내기"뿐이고,
 * 이건 부모 본인 카카오 계정이 앱에 연결되어 있어야 한다.
 * 기본 채널은 이메일이고, 카카오는 요약 + 링크 보조 채널이다.
 */
import type { ErrorCause, SubjectKey } from '../types';

/* ─────────────────────── 채널 ─────────────────────── */

export type Channel = 'email' | 'kakao_self' | 'telegram';

export interface ChannelConfig {
  email?: { to: string[]; from: string; apiKey: string };
  /** 카카오 "나에게 보내기". 부모 계정별로 토큰을 따로 가진다 */
  kakaoSelf?: Array<{ label: string; refreshToken: string }>;
  telegram?: { botToken: string; chatIds: string[] };
}

export const KAKAO_SELF_ENDPOINT = 'https://kapi.kakao.com/v2/api/talk/memo/default/send';

/* ─────────────────────── 리포트 ─────────────────────── */

export type ReportKind = 'weekly' | 'exam_prep' | 'exam_result' | 'alert';

export interface WeeklyReport {
  kind: 'weekly';
  periodStart: string;
  periodEnd: string;
  /** 1번 항목. 리포트에서 부모가 유일하게 반드시 읽는 줄 */
  headline: string;
  activity: {
    daysCompleted: number;
    daysPlanned: number;
    totalMinutes: number;
    streak: number;
    byWeekday: Array<{ weekday: number; minutes: number; planned: number }>;
  };
  mastery: Array<{ subject: SubjectKey; score: number; delta: number }>;
  causeMix: Array<{ cause: ErrorCause; ratio: number; delta: number }>;
  weakStandards: Array<{ code: string; label: string; score: number; prescription: string }>;
  nextWeek: { rotation: Array<{ weekday: number; subjects: SubjectKey[] }>; focusUnits: string[] };
  exam?: { kind: 'midterm' | 'final'; daysLeft: number; topForecastUnits: string[] };
}

/**
 * 한 줄 요약 생성. 여기에 격려 문구를 넣지 않는다 (SPEC 11.3).
 * 무엇이 됐고 무엇이 안 됐는지만.
 */
export function buildHeadline(r: Omit<WeeklyReport, 'headline' | 'kind'>): string {
  const { daysCompleted, daysPlanned } = r.activity;
  const worst = [...r.mastery].sort((a, b) => a.score - b.score)[0];
  const dropped = r.mastery.filter((m) => m.delta <= -5).map((m) => m.subject);

  const parts = [`이번 주 ${daysCompleted}/${daysPlanned}일 완료.`];
  if (dropped.length) {
    parts.push(`${dropped.map(ko).join('·')} 숙달도가 떨어졌습니다.`);
  } else if (worst && worst.score < 60) {
    parts.push(`${ko(worst.subject)}가 계속 걸려 있습니다.`);
  }
  if (r.exam && r.exam.daysLeft <= 21) {
    parts.push(`시험 D-${r.exam.daysLeft}.`);
  }
  return parts.join(' ');
}

const KO: Record<SubjectKey, string> = {
  korean: '국어',
  math: '수학',
  english: '영어',
  social: '사회',
  science: '과학',
};
const ko = (s: SubjectKey) => KO[s];

/* ─────────────────── 채널별 렌더 ─────────────────── */

/** 카카오 "나에게 보내기"는 짧아야 한다. 3줄 + 링크. */
export function renderKakaoSummary(r: WeeklyReport, deepLink: string) {
  const worst = [...r.mastery].sort((a, b) => a.score - b.score)[0];
  return {
    object_type: 'text',
    text: [
      `📘 주간 학습 리포트 (${r.periodStart.slice(5)}~${r.periodEnd.slice(5)})`,
      r.headline,
      `학습 ${r.activity.daysCompleted}/${r.activity.daysPlanned}일 · 총 ${r.activity.totalMinutes}분`,
      worst ? `가장 약한 과목: ${ko(worst.subject)} ${Math.round(worst.score)}점` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    link: { web_url: deepLink, mobile_web_url: deepLink },
    button_title: '전체 리포트 보기',
  };
}

/** 이메일은 전문. 순서를 바꾸지 말 것 (SPEC 11.3의 고정 7단) */
export function renderEmailHtml(r: WeeklyReport): string {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#5A6879;font-size:13px">${label}</td>` +
    `<td style="padding:6px 0;font-size:13px;font-weight:600;color:#1B2430">${value}</td></tr>`;

  return `<!doctype html><html lang="ko"><body style="margin:0;background:#F5F7FA;
padding:24px;font-family:-apple-system,'Pretendard',sans-serif;color:#1B2430">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #E6EBF2;border-radius:14px;padding:24px">
  <div style="font-size:11px;letter-spacing:.12em;color:#2F6FED;font-weight:700">주간 학습 리포트</div>
  <div style="font-size:12px;color:#5A6879;margin-top:4px">${r.periodStart} ~ ${r.periodEnd}</div>
  <p style="font-size:16px;font-weight:700;line-height:1.5;margin:16px 0 20px">${r.headline}</p>

  <h3 style="font-size:13px;margin:20px 0 8px">학습량</h3>
  <table style="width:100%;border-collapse:collapse">
    ${row('완료', `${r.activity.daysCompleted} / ${r.activity.daysPlanned}일`)}
    ${row('총 학습시간', `${r.activity.totalMinutes}분`)}
    ${row('연속', `${r.activity.streak}일`)}
  </table>

  <h3 style="font-size:13px;margin:24px 0 8px">과목별 숙달도</h3>
  <table style="width:100%;border-collapse:collapse">
    ${r.mastery
      .map((m) => {
        const sign = m.delta > 0 ? '+' : '';
        const color = m.delta >= 0 ? '#17A673' : '#E14B4B';
        return row(
          ko(m.subject),
          `${Math.round(m.score)}점 <span style="color:${color}">(${sign}${Math.round(m.delta)})</span>`,
        );
      })
      .join('')}
  </table>

  <h3 style="font-size:13px;margin:24px 0 8px">틀린 원인</h3>
  <table style="width:100%;border-collapse:collapse">
    ${r.causeMix.map((c) => row(CAUSE_KO[c.cause], `${Math.round(c.ratio * 100)}%`)).join('')}
  </table>

  <h3 style="font-size:13px;margin:24px 0 8px">이번 주 취약 성취기준</h3>
  ${r.weakStandards
    .map(
      (w) => `<div style="border-left:3px solid #E14B4B;padding:8px 12px;margin-bottom:8px;background:#FEF6F6">
      <div style="font-size:13px;font-weight:600">${w.label} · ${Math.round(w.score)}점</div>
      <div style="font-size:12px;color:#5A6879;margin-top:3px">${w.prescription}</div></div>`,
    )
    .join('')}

  <h3 style="font-size:13px;margin:24px 0 8px">다음 주</h3>
  <div style="font-size:13px;line-height:1.7;color:#5A6879">
    집중 단원: ${r.nextWeek.focusUnits.join(' · ') || '없음'}
  </div>

  ${
    r.exam
      ? `<div style="margin-top:24px;border:1px solid #F6DCDC;background:#FEF6F6;border-radius:10px;padding:14px">
      <div style="font-size:13px;font-weight:700;color:#E14B4B">
        ${r.exam.kind === 'midterm' ? '중간고사' : '기말고사'} D-${r.exam.daysLeft}</div>
      <div style="font-size:12px;color:#5A6879;margin-top:6px">
        출제 예상 상위: ${r.exam.topForecastUnits.join(' · ')}</div></div>`
      : ''
  }

  <p style="font-size:11px;color:#9AA6B4;margin-top:24px;line-height:1.6">
    이 리포트는 아이도 앱에서 동일하게 볼 수 있습니다. 등수·또래 비교는 포함하지 않습니다.
  </p>
</div></body></html>`;
}

const CAUSE_KO: Record<ErrorCause, string> = {
  concept_gap: '개념 미형성',
  calc_slip: '계산 실수',
  misread: '문제 해석 오류',
  careless: '부주의',
  timeout: '시간 부족',
};

/* ─────────────────── 발송 ─────────────────── */

export interface DeliveryResult {
  channel: Channel;
  target: string;
  ok: boolean;
  error?: string;
  attempt: number;
}

/**
 * 이메일 우선, 카카오 보조. 카카오 실패는 이메일로 폴백한다.
 * 실패를 조용히 삼키지 않는다 — 안 갔는데 간 줄 아는 상황이 제일 나쁘다.
 */
export async function deliver(
  report: WeeklyReport,
  config: ChannelConfig,
  deepLink: string,
  send: {
    email: (to: string[], subject: string, html: string) => Promise<void>;
    kakaoSelf: (refreshToken: string, template: object) => Promise<void>;
    telegram?: (chatId: string, text: string) => Promise<void>;
  },
): Promise<DeliveryResult[]> {
  const results: DeliveryResult[] = [];
  const subject = `[주간 리포트] ${report.periodStart.slice(5)}~${report.periodEnd.slice(5)} · ${report.headline}`;

  if (config.email) {
    results.push(await attempt('email', config.email.to.join(','), () =>
      send.email(config.email!.to, subject, renderEmailHtml(report)),
    ));
  }

  for (const acc of config.kakaoSelf ?? []) {
    const r = await attempt('kakao_self', acc.label, () =>
      send.kakaoSelf(acc.refreshToken, renderKakaoSummary(report, deepLink)),
    );
    results.push(r);
    // 토큰 만료 등으로 실패하면 앱에 재연결 카드를 띄워야 한다
    if (!r.ok) results.push({ ...r, error: `${r.error} (재연결 필요)` });
  }

  if (config.telegram && send.telegram) {
    for (const id of config.telegram.chatIds) {
      results.push(await attempt('telegram', id, () =>
        send.telegram!(id, `${report.headline}\n${deepLink}`),
      ));
    }
  }

  return results;
}

async function attempt(channel: Channel, target: string, fn: () => Promise<void>): Promise<DeliveryResult> {
  for (let i = 1; i <= 2; i++) {
    try {
      await fn();
      return { channel, target, ok: true, attempt: i };
    } catch (e) {
      if (i === 2) return { channel, target, ok: false, error: String(e), attempt: i };
      await new Promise((r) => setTimeout(r, 1800_000)); // 30분 후 1회 재시도
    }
  }
  return { channel, target, ok: false, error: 'unreachable', attempt: 2 };
}

/* ─────────────────── 즉시 알림 ─────────────────── */

export interface AlertRule {
  id: string;
  label: string;
  enabled: boolean;
  check: (ctx: AlertContext) => string | null; // 메시지 반환 시 발동
}

export interface AlertContext {
  missedDaysInARow: number;
  masteryDropBySubject: Array<{ subject: SubjectKey; drop: number }>;
  daysToExam: number | null;
  examScopeProgress: number; // 0~1
}

export const ALERT_RULES: AlertRule[] = [
  {
    id: 'streak_broken',
    label: '3일 연속 미완료',
    enabled: true,
    check: (c) => (c.missedDaysInARow >= 3 ? `${c.missedDaysInARow}일 연속으로 학습을 건너뛰었습니다.` : null),
  },
  {
    id: 'mastery_drop',
    label: '숙달도 급락',
    enabled: true,
    check: (c) => {
      const hit = c.masteryDropBySubject.find((m) => m.drop >= 15);
      return hit ? `${ko(hit.subject)} 숙달도가 한 주에 ${Math.round(hit.drop)}점 떨어졌습니다.` : null;
    },
  },
  {
    id: 'exam_behind',
    label: '시험 D-7 진도 부족',
    enabled: true,
    check: (c) =>
      c.daysToExam !== null && c.daysToExam <= 7 && c.examScopeProgress < 0.6
        ? `시험 D-${c.daysToExam}인데 범위 진도가 ${Math.round(c.examScopeProgress * 100)}%입니다.`
        : null,
  },
];

/** 하루 최대 1건. 이걸 안 막으면 부모가 알림을 꺼버린다. */
export function pickDailyAlert(ctx: AlertContext, sentToday: number): string | null {
  if (sentToday >= 1) return null;
  for (const rule of ALERT_RULES) {
    if (!rule.enabled) continue;
    const msg = rule.check(ctx);
    if (msg) return msg;
  }
  return null;
}
