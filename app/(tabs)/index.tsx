/**
 * 홈 — 과목이 첫 화면이다 (SPEC 10)
 *
 * 이 화면이 답해야 하는 것 둘:
 *   1) 지금 어느 과목을 할까
 *   2) 그 과목에서 나는 어디까지 왔나 (기초 → 응용 → 심화)
 *
 * 오늘 로테이션은 강조일 뿐 잠금이 아니다. 하고 싶은 과목을 언제든 누를 수 있다.
 */
import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { color, LEVEL_COLOR, LEVEL_LABEL, radius, space, SUBJECT_COLOR, SUBJECT_LABEL } from '../../src/theme/tokens';
import { Badge, Button, Card, Divider, Empty, Eyebrow, ProgressBar, Row, SectionTitle, Spacer, T } from '../../src/theme/ui';
import { useApp, type SubjectCardData } from '../../src/store/useApp';
import { SUBJECT_BUDGET_SEC } from '../../src/engine/sessionBuilder';
import type { Difficulty } from '../../src/types';

const LEVELS: Difficulty[] = ['basic', 'applied', 'advanced'];

export default function HomeScreen() {
  const { today, subjects, settings, daysToExam, examLabel, reviewCount, capturesToday, refresh } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const active = subjects.find((s) => s.subject === settings.activeSubject) ?? null;

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const examMode = today?.mode === 'exam';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: color.bg }}
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.section }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.accent} />}
    >
      {/* 시험대비 모드 — D-21에 자동 전환 (SPEC 7.1) */}
      {examMode && daysToExam !== null ? (
        <Card tone="wrong" style={{ marginBottom: space.lg }}>
          <Eyebrow tint={color.wrong}>{examLabel ?? '시험'}</Eyebrow>
          <T size="display" bold style={{ marginTop: space.xs }}>
            D-{daysToExam}
          </T>
          <T size="caption" tone="muted" style={{ marginTop: space.xs }}>
            {planLabel(daysToExam)} · 이 기간엔 단계 잠금 없이 범위 전체를 돌아요.
          </T>
        </Card>
      ) : null}

      <Row justify="space-between" align="flex-end">
        <View>
          <Eyebrow>
            {new Date().getMonth() + 1}월 {new Date().getDate()}일 {today?.weekdayLabel ?? ''}요일
          </Eyebrow>
          <T size="title" bold style={{ marginTop: space.xs }}>
            {active ? SUBJECT_LABEL[active.subject] : '과목을 골라 주세요'}
          </T>
        </View>
        <Button label="과목 바꾸기" variant="ghost" onPress={() => router.push('/intro?change=1')} />
      </Row>

      {today?.note ? (
        <T size="caption" tone="muted" style={{ marginTop: space.xs }}>
          {today.note}
        </T>
      ) : null}

      <Spacer h={space.lg} />

      {!active ? (
        <Empty
          title="아직 과목을 안 골랐어요"
          body="어느 과목부터 할지 먼저 정해요."
          action={{ label: '과목 고르기', onPress: () => router.push('/intro') }}
        />
      ) : (
        <SubjectCard data={active} daysToExam={daysToExam} examMode={examMode} />
      )}

      <Spacer h={space.xl} />
      <Divider />
      <Spacer h={space.lg} />

      <SectionTitle hint="찍은 자료는 다음 세션의 '내 자료' 단계로 들어가요.">오늘의 캡처</SectionTitle>
      <Card>
        <Row justify="space-between">
          <View>
            <T size="caption" tone="muted">
              오늘 찍은 자료
            </T>
            <T size="title" bold style={{ marginTop: space.xs }}>
              {capturesToday}장
            </T>
          </View>
          <Button label={capturesToday ? '더 찍기' : '찍기'} variant="secondary" onPress={() => router.push('/capture')} />
        </Row>

        <Spacer h={space.md} />
        <Divider />
        <Spacer h={space.md} />

        {/* 문제집은 매일 하는 일이 아니라 탭에 두지 않는다. 찍기 옆에 조용히 둔다. */}
        <Row justify="space-between">
          <View style={{ flex: 1, paddingRight: space.md }}>
            <T size="caption" tone="muted">
              문제집 · 기출
            </T>
            <T size="micro" tone="faint" style={{ marginTop: space.xs }}>
              PDF로 올리면 개념만 뽑아 정리해요
            </T>
          </View>
          <Button label="올리기" variant="ghost" onPress={() => router.push('/upload')} />
        </Row>

        {reviewCount > 0 ? (
          <>
            <Spacer h={space.md} />
            <Divider />
            <Spacer h={space.md} />
            <Row justify="space-between">
              <Row gap={space.sm}>
                <Badge label="확인 필요" tint={color.warn} />
                <T size="caption" tone="muted">
                  글씨를 확실히 못 읽은 {reviewCount}건
                </T>
              </Row>
              <Button label="검수" variant="ghost" onPress={() => router.push('/review')} />
            </Row>
          </>
        ) : null}
      </Card>
    </ScrollView>
  );
}

/* ─────────────────── 과목 카드 ─────────────────── */

function SubjectCard({
  data,
  daysToExam,
  examMode,
}: {
  data: SubjectCardData;
  daysToExam: number | null;
  examMode: boolean;
}) {
  const { subject, progress, ratio, common, mine, total, clinicCount, today, doneToday } = data;
  const tint = SUBJECT_COLOR[subject];
  const minutes = Math.round(SUBJECT_BUDGET_SEC[subject] / 60);

  return (
    <Card
      style={{ marginBottom: space.md, borderLeftWidth: 4, borderLeftColor: tint }}
      onPress={
        total
          ? () =>
              router.push({
                pathname: '/session/[subject]',
                params: { subject, clinic: '0', dte: daysToExam === null ? '' : String(daysToExam) },
              })
          : undefined
      }
    >
      <Row justify="space-between" align="flex-start">
        <View style={{ flex: 1 }}>
          <Row gap={space.sm}>
            <T size="title" bold>
              {SUBJECT_LABEL[subject]}
            </T>
            {today ? <Badge label="오늘 순서" tint={tint} /> : null}
            {doneToday ? <Badge label="완료" tint={color.correct} /> : null}
          </Row>
          <T size="caption" tone="muted" style={{ marginTop: space.xs }}>
            {minutes}분 · 공통 {common}문항 · 내 자료 {mine}문항
          </T>
        </View>
        {doneToday ? (
          <View style={[stamp, { borderColor: color.correct }]}>
            <T size="caption" tone="correct" bold>
              끝
            </T>
          </View>
        ) : total ? (
          <T size="title" tone="faint">
            ›
          </T>
        ) : null}
      </Row>

      {!total ? (
        <T size="caption" tone="muted" style={{ marginTop: space.md }}>
          아직 이 과목 문항이 없어요. 유인물을 찍으면 여기에 쌓여요.
        </T>
      ) : (
        <>
          <Spacer h={space.lg} />
          {/* 시험대비 모드에서는 세션이 잠금을 무시하고 범위 전체를 돈다 (SPEC 7).
              그런데 사다리는 계속 자물쇠를 달고 있어서, 바로 위 D-day 카드의
              "단계 잠금 없이 범위 전체를 돌아요"와 같은 화면에서 서로 어긋났다. */}
          <LevelLadder
            level={progress.level}
            appliedUnlocked={examMode || progress.appliedUnlocked}
            advancedUnlocked={examMode || progress.advancedUnlocked}
          />

          <Spacer h={space.md} />
          <ProgressBar value={ratio} tint={LEVEL_COLOR[progress.level]} />
          <T size="micro" tone="faint" style={{ marginTop: space.sm }}>
            {examMode ? '시험 기간이라 응용·심화까지 함께 나와요.' : progress.nextStepLabel}
          </T>

          {mine === 0 ? (
            <T size="micro" tone="faint" style={{ marginTop: space.xs }}>
              내 자료가 없어서 공통 문제로만 진행해요.
            </T>
          ) : null}

          {clinicCount > 0 ? (
            <Row gap={space.sm} style={{ marginTop: space.md }}>
              <Badge label={'오답 ' + clinicCount} tint={color.wrong} />
              <T size="micro" tone="faint">
                토요일 오답 클리닉에서 다시 나와요.
              </T>
            </Row>
          ) : null}
        </>
      )}
    </Card>
  );
}

/** 기초 → 응용 → 심화. 잠긴 단계는 흐리게, 지금 단계는 채워서. */
function LevelLadder({
  level,
  appliedUnlocked,
  advancedUnlocked,
}: {
  level: Difficulty;
  appliedUnlocked: boolean;
  advancedUnlocked: boolean;
}) {
  const unlocked: Record<Difficulty, boolean> = {
    basic: true,
    applied: appliedUnlocked,
    advanced: advancedUnlocked,
  };

  return (
    <Row gap={space.xs}>
      {LEVELS.map((lv, i) => {
        const on = unlocked[lv];
        const current = lv === level;
        return (
          <React.Fragment key={lv}>
            {i > 0 ? (
              <T size="micro" tone="faint">
                ›
              </T>
            ) : null}
            <View
              style={[
                levelChip,
                on
                  ? current
                    ? { backgroundColor: LEVEL_COLOR[lv], borderColor: LEVEL_COLOR[lv] }
                    : { borderColor: LEVEL_COLOR[lv] }
                  : { borderColor: color.line, backgroundColor: color.surfaceAlt },
              ]}
            >
              <T size="micro" bold tone={on ? (current ? 'onAccent' : 'default') : 'faint'}>
                {on ? '' : '🔒 '}
                {LEVEL_LABEL[lv]}
              </T>
            </View>
          </React.Fragment>
        );
      })}
    </Row>
  );
}

const levelChip = {
  paddingHorizontal: space.md,
  paddingVertical: 5,
  borderRadius: radius.pill,
  borderWidth: 1,
};

const stamp = {
  width: 40,
  height: 40,
  borderRadius: radius.pill,
  borderWidth: 2,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  transform: [{ rotate: '-12deg' }],
};

/** SPEC 7.3 D-21 플랜 */
function planLabel(d: number): string {
  if (d >= 15) return '범위 전체 1회독 · 미학습 단원 찾기';
  if (d >= 8) return '취약 단원 집중 + 오답 클리닉 매일';
  if (d >= 4) return '실전 모의고사 과목당 2회';
  return '오답만 + 개념카드 고속 회전';
}
