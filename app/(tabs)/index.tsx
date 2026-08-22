/**
 * 홈 — 오늘의 학습 (SPEC 10)
 *
 * 이 화면이 답해야 하는 것은 하나다: "오늘 뭘 하면 되지?"
 * 그래서 오늘 할 과목 카드가 가장 크고, 나머지는 조용하다.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { color, radius, space, SUBJECT_COLOR, SUBJECT_LABEL } from '../../src/theme/tokens';
import { Badge, Button, Card, Divider, Empty, Eyebrow, ProgressBar, Row, SectionTitle, Spacer, T } from '../../src/theme/ui';
import { useApp } from '../../src/store/useApp';
import { countClinicItems, countItems, findSession } from '../../src/db/repo';
import { ymd } from '../../src/engine/spacedRepetition';
import { SUBJECT_BUDGET_SEC } from '../../src/engine/sessionBuilder';
import type { SubjectKey } from '../../src/types';

export default function HomeScreen() {
  const { today, daysToExam, examLabel, reviewCount, capturesToday, refresh, settings } = useApp();
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [bank, setBank] = useState<Record<string, number>>({});
  const [wrong, setWrong] = useState<Record<string, number>>({});
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!today) return;
    const doneMap: Record<string, boolean> = {};
    const bankMap: Record<string, number> = {};
    const wrongMap: Record<string, number> = {};
    for (const s of today.subjects) {
      const session = await findSession(ymd(new Date()), s);
      doneMap[s] = !!session?.completed_at;
      bankMap[s] = (await countItems(s)).total;
      wrongMap[s] = await countClinicItems(s);
    }
    setDone(doneMap);
    setBank(bankMap);
    setWrong(wrongMap);
  }, [today]);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    await load();
    setRefreshing(false);
  };

  const examMode = today?.mode === 'exam';
  const completedCount = today ? today.subjects.filter((s) => done[s]).length : 0;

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
            {planLabel(daysToExam)}
          </T>
        </Card>
      ) : null}

      <Eyebrow>{new Date().getMonth() + 1}월 {new Date().getDate()}일 {today?.weekdayLabel ?? ''}요일</Eyebrow>
      <T size="title" bold style={{ marginTop: space.xs }}>
        {today?.mode === 'rest' ? '오늘은 쉬는 날' : today?.mode === 'clinic' ? '오답 클리닉' : '오늘의 학습'}
      </T>
      {today?.note ? (
        <T size="caption" tone="muted" style={{ marginTop: space.xs }}>
          {today.note}
        </T>
      ) : null}

      <Spacer h={space.lg} />

      {!today || !today.subjects.length ? (
        <Empty
          title="오늘은 예정된 학습이 없어요"
          body="오늘 배운 유인물을 찍어두면 내일 문제로 나와요."
          action={{ label: '유인물 찍기', onPress: () => router.push('/capture') }}
        />
      ) : (
        <>
          <Row justify="space-between" style={{ marginBottom: space.sm }}>
            <T size="caption" tone="muted">
              {completedCount} / {today.subjects.length}과목 완료
            </T>
            <T size="caption" tone="muted">
              약 {Math.round(today.totalSec / 60)}분
            </T>
          </Row>
          <ProgressBar value={completedCount / today.subjects.length} />
          <Spacer h={space.lg} />

          {today.subjects.map((s) => (
            <SubjectCard
              key={s}
              subject={s}
              done={!!done[s]}
              bankCount={bank[s] ?? 0}
              wrongCount={wrong[s] ?? 0}
              promoted={today.promoted.includes(s)}
              clinic={today.mode === 'clinic'}
              daysToExam={daysToExam}
            />
          ))}
        </>
      )}

      <Spacer h={space.xl} />
      <Divider />
      <Spacer h={space.lg} />

      <SectionTitle hint="검수는 하루 2~3건을 넘지 않게 임계값을 조절해요.">오늘의 캡처</SectionTitle>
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
          <Button
            label={capturesToday ? '더 찍기' : '찍기'}
            variant="secondary"
            onPress={() => router.push('/capture')}
          />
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

      {settings.enabledSubjects.length === 1 ? (
        <>
          <Spacer h={space.lg} />
          <T size="micro" tone="faint">
            지금은 {SUBJECT_LABEL[settings.enabledSubjects[0]]}만 켜져 있어요. 2주간 매일 찍는 습관이 붙으면 설정에서 과목을 늘려요.
          </T>
        </>
      ) : null}
    </ScrollView>
  );
}

function SubjectCard({
  subject,
  done,
  bankCount,
  wrongCount,
  promoted,
  clinic,
  daysToExam,
}: {
  subject: SubjectKey;
  done: boolean;
  bankCount: number;
  wrongCount: number;
  promoted: boolean;
  clinic: boolean;
  daysToExam: number | null;
}) {
  const tint = SUBJECT_COLOR[subject];
  const minutes = Math.round(SUBJECT_BUDGET_SEC[subject] / 60);

  return (
    <Card
      style={{ marginBottom: space.md, borderLeftWidth: 4, borderLeftColor: tint }}
      onPress={
        bankCount
          ? () =>
              router.push({
                pathname: '/session/[subject]',
                params: { subject, clinic: clinic ? '1' : '0', dte: daysToExam === null ? '' : String(daysToExam) },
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
            {promoted ? <Badge label="오늘 찍은 것" tint={tint} /> : null}
            {done ? <Badge label="완료" tint={color.correct} /> : null}
          </Row>
          <T size="caption" tone="muted" style={{ marginTop: space.xs }}>
            {clinic && wrongCount > 0
              ? '오답 ' + wrongCount + '문항 다시'
              : minutes + '분 · 문제은행 ' + bankCount + '문항'}
          </T>
        </View>

        {done ? (
          <View style={[stamp, { borderColor: color.correct }]}>
            <T size="caption" tone="correct" bold>
              끝
            </T>
          </View>
        ) : bankCount ? (
          <T size="title" tone="faint">
            ›
          </T>
        ) : null}
      </Row>

      {!bankCount ? (
        <T size="caption" tone="muted" style={{ marginTop: space.md }}>
          아직 이 과목 문항이 없어요. 유인물을 찍으면 여기에 쌓여요.
        </T>
      ) : null}
    </Card>
  );
}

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
