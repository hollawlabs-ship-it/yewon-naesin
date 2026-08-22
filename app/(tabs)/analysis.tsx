/**
 * 분석 리포트 (SPEC 10 · v0.4)
 *
 * 여기서 보여줄 것은 점수가 아니라 "무엇이 왜 틀렸는가"다.
 * 표본이 적을 때 그럴듯한 숫자를 만들어내지 않는다 — 부족하면 부족하다고 말한다.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { CAUSE_LABEL, color, space, SUBJECT_COLOR, SUBJECT_LABEL } from '../../src/theme/tokens';
import { Card, Divider, Empty, Eyebrow, ProgressBar, Row, Screen, SectionTitle, Spacer, T } from '../../src/theme/ui';
import { attemptsBetween, listMastery, listUnits } from '../../src/db/repo';
import { causeMix } from '../../src/engine/errorCause';
import { addDays, ymd } from '../../src/engine/spacedRepetition';
import { computeForecast, forecastCaveat, riskScore } from '../../src/engine/forecast';
import { useApp } from '../../src/store/useApp';
import type { ErrorCause, SubjectKey } from '../../src/types';

const ALL: SubjectKey[] = ['korean', 'math', 'english', 'social', 'science'];

/** 이 아래로는 비율을 말하지 않는다. 1건을 100%라고 하면 숫자가 거짓이 된다. */
const CAUSE_MIN_SAMPLES = 5;

export default function AnalysisScreen() {
  const { settings } = useApp();
  // 지금 공부하는 과목만 본다. 안 고른 상태면 빈 화면 대신 아무것도 계산하지 않는다.
  const activeSubjects = useMemo(
    () => (settings.activeSubject ? [settings.activeSubject] : []),
    [settings.activeSubject],
  );
  const [weekAttempts, setWeekAttempts] = useState<{ total: number; correct: number; causes: ErrorCause[] }>({
    total: 0,
    correct: 0,
    causes: [],
  });
  const [mastery, setMastery] = useState<Array<{ standard_code: string; subject: SubjectKey; score: number; attempts: number }>>([]);
  const [forecast, setForecast] = useState<Array<{ label: string; probability: number; mastery: number }>>([]);
  const [caveat, setCaveat] = useState<string | null>(null);

  const load = useCallback(async () => {
    const now = new Date();
    const from = addDays(now, -7) + 'T00:00:00';
    const to = ymd(now) + 'T23:59:59';

    const attempts = await attemptsBetween(from, to);
    setWeekAttempts({
      total: attempts.length,
      correct: attempts.filter((a) => a.correct).length,
      causes: attempts.filter((a) => !a.correct && a.cause).map((a) => a.cause as ErrorCause),
    });

    const m = await listMastery();
    setMastery(m);

    // 출제 예상 — 캡처가 쌓여야 의미가 생긴다
    const masteryByCode = Object.fromEntries(m.map((x) => [x.standard_code, x.score]));
    const inputs = [];
    for (const subject of activeSubjects) {
      for (const u of await listUnits(subject)) {
        const path = JSON.parse(u.path) as string[];
        inputs.push({
          unitId: u.id,
          unitPath: path,
          subject,
          weeklyHours: 3,
          notePages: 0,
          emphasisHits: 0,
          pastExamFreq: 0,
          mastery: u.standard_code ? (masteryByCode[u.standard_code] ?? 0) : 0,
        });
      }
    }
    const f = computeForecast(inputs);
    setForecast(
      [...f]
        .sort((a, b) => riskScore(b) - riskScore(a))
        .slice(0, 5)
        .map((x) => ({ label: x.unitPath[x.unitPath.length - 1] ?? x.unitPath[0], probability: x.probability, mastery: x.mastery })),
    );
    setCaveat(forecastCaveat(f));
  }, [activeSubjects]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const mix = causeMix(weekAttempts.causes);
  const rate = weekAttempts.total ? Math.round((weekAttempts.correct / weekAttempts.total) * 100) : 0;
  const wrongTotal = weekAttempts.causes.length;
  const enoughCauseSamples = wrongTotal >= CAUSE_MIN_SAMPLES;

  const subjectScores = activeSubjects.map((s) => {
    const rows = mastery.filter((m) => m.subject === s);
    const score = rows.length ? Math.round(rows.reduce((a, b) => a + b.score, 0) / rows.length) : 0;
    return { subject: s, score };
  });

  return (
    <Screen>
      <Eyebrow>최근 7일</Eyebrow>
      <T size="title" bold style={{ marginTop: space.xs }}>
        분석
      </T>
      <Spacer />

      {weekAttempts.total === 0 ? (
        <Empty title="아직 분석할 기록이 없어요" body="세션을 몇 번 마치면 여기에 틀린 원인이 쌓여요." />
      ) : (
        <>
          <Card>
            <Row justify="space-between">
              <View>
                <T size="micro" tone="faint">
                  푼 문항
                </T>
                <T size="title" bold style={{ marginTop: space.xs }}>
                  {weekAttempts.total}
                </T>
              </View>
              <View>
                <T size="micro" tone="faint">
                  정답률
                </T>
                <T size="title" bold style={{ marginTop: space.xs }}>
                  {rate}%
                </T>
              </View>
              <View>
                <T size="micro" tone="faint">
                  틀린 문항
                </T>
                <T size="title" bold style={{ marginTop: space.xs }}>
                  {weekAttempts.total - weekAttempts.correct}
                </T>
              </View>
            </Row>
          </Card>

          <Spacer h={space.xl} />

          <SectionTitle hint="성적보다 이 비율이 중요해요. 처방이 달라지거든요.">틀린 원인</SectionTitle>
          <Card>
            {mix
              .filter((c) => c.count > 0)
              .map((c, i) => (
                <View key={c.cause} style={{ marginTop: i ? space.md : 0 }}>
                  <Row justify="space-between" style={{ marginBottom: space.xs }}>
                    <T size="caption">{CAUSE_LABEL[c.cause]}</T>
                    <T size="caption" tone="muted">
                      {/* 표본이 적으면 비율이 거짓말을 한다. 1건을 100%라고 말하지 않는다 */}
                      {enoughCauseSamples ? Math.round(c.ratio * 100) + '% · ' : ''}
                      {c.count}건
                    </T>
                  </Row>
                  <ProgressBar value={c.ratio} tint={CAUSE_TINT[c.cause]} />
                </View>
              ))}
            {mix.every((c) => c.count === 0) ? (
              <T size="caption" tone="muted">
                이번 주에 틀린 문항이 없어요.
              </T>
            ) : !enoughCauseSamples ? (
              <T size="micro" tone="faint" style={{ marginTop: space.md }}>
                틀린 문항이 {wrongTotal}건뿐이라 비율은 아직 참고치예요. {CAUSE_MIN_SAMPLES}건쯤 쌓이면 추이가 보여요.
              </T>
            ) : null}
          </Card>
        </>
      )}

      <Spacer h={space.xl} />
      <Divider />
      <Spacer h={space.lg} />

      <SectionTitle>과목별 숙달도</SectionTitle>
      {subjectScores.every((s) => s.score === 0) ? (
        <Card>
          <T size="caption" tone="muted">
            아직 숙달도를 계산할 만큼 풀지 않았어요. 성취기준마다 2회 이상 풀면 점수가 나와요.
          </T>
        </Card>
      ) : (
        <Card style={subjectScores.length > 2 ? { alignItems: 'center' } : undefined}>
          {/* 과목이 한둘이면 5각 레이더는 형태가 안 나온다. v0.1은 과학 하나라 이게 첫 화면이다. */}
          {subjectScores.length > 2 ? (
            <>
              <Radar values={subjectScores} />
              <Spacer h={space.md} />
              <Row wrap gap={space.md} justify="center">
                {subjectScores.map((v) => (
                  <Row key={v.subject} gap={space.xs}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: SUBJECT_COLOR[v.subject] }} />
                    <T size="micro" tone="muted">
                      {SUBJECT_LABEL[v.subject]} {v.score}
                    </T>
                  </Row>
                ))}
              </Row>
            </>
          ) : (
            subjectScores.map((v, i) => (
              <View key={v.subject} style={{ marginTop: i ? space.lg : 0 }}>
                <Row justify="space-between" style={{ marginBottom: space.xs }}>
                  <T size="caption">{SUBJECT_LABEL[v.subject]}</T>
                  <T size="caption" tone="muted">
                    {v.score}점
                  </T>
                </Row>
                <ProgressBar value={v.score / 100} tint={SUBJECT_COLOR[v.subject]} />
              </View>
            ))
          )}
        </Card>
      )}

      <Spacer h={space.xl} />
      <Divider />
      <Spacer h={space.lg} />

      <SectionTitle hint="확률이 높고 숙달도가 낮은 단원이 위로 올라와요.">출제 예상 · 위험 단원</SectionTitle>
      {forecast.length === 0 ? (
        <Card>
          <T size="caption" tone="muted">
            단원 정보가 아직 없어요.
          </T>
        </Card>
      ) : (
        <Card>
          {forecast.map((f, i) => (
            <View key={f.label + i} style={{ marginTop: i ? space.lg : 0 }}>
              <Row justify="space-between" style={{ marginBottom: space.xs }}>
                <T size="caption" style={{ flex: 1 }} numberOfLines={1}>
                  {f.label}
                </T>
                <T size="micro" tone="faint">
                  출제 {Math.round(f.probability * 100)}% · 숙달 {Math.round(f.mastery)}
                </T>
              </Row>
              <ProgressBar value={f.probability} tint={color.wrong} />
              <View style={{ marginTop: space.xs }}>
                <ProgressBar value={f.mastery / 100} tint={color.correct} />
              </View>
            </View>
          ))}
        </Card>
      )}

      {caveat ? (
        <>
          <Spacer h={space.md} />
          <Card tone="warn">
            <T size="caption" tone="muted">
              {caveat}
            </T>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const CAUSE_TINT: Record<ErrorCause, string> = {
  concept_gap: color.wrong,
  calc_slip: color.warn,
  misread: color.english,
  careless: color.accent,
  timeout: color.textMuted,
};

/** 5각 레이더 (SPEC 11.3 3번 항목과 같은 그림) */
function Radar({ values }: { values: Array<{ subject: SubjectKey; score: number }> }) {
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 28;
  const axes = ALL;
  const byKey = Object.fromEntries(values.map((v) => [v.subject, v.score]));

  const point = (i: number, ratio: number) => {
    const angle = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
    return [cx + Math.cos(angle) * r * ratio, cy + Math.sin(angle) * r * ratio];
  };

  const polygon = axes.map((k, i) => point(i, Math.max(0.04, (byKey[k] ?? 0) / 100)).join(',')).join(' ');

  return (
    <Svg width={size} height={size}>
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <Polygon
          key={ring}
          points={axes.map((_, i) => point(i, ring).join(',')).join(' ')}
          fill="none"
          stroke={color.line}
          strokeWidth={1}
        />
      ))}
      {axes.map((_, i) => {
        const [x, y] = point(i, 1);
        return <Line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={color.line} strokeWidth={1} />;
      })}
      <Polygon points={polygon} fill={color.accent + '33'} stroke={color.accent} strokeWidth={2} />
      {axes.map((k, i) => {
        const [x, y] = point(i, 1);
        return <Circle key={k} cx={x} cy={y} r={3} fill={SUBJECT_COLOR[k]} />;
      })}
    </Svg>
  );
}
