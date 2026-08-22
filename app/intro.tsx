/**
 * 인트로 — 어느 과목부터 할지 고른다.
 *
 * 앱을 처음 열면 여기가 첫 화면이다. 과목은 "설정"이 아니라 "지금 뭘 하는지"라서
 * 설정 화면 깊숙이 두지 않고 맨 앞에 세운다.
 *
 * 준비된 문항 수를 같이 보여준다. 아무 표시 없이 다섯 개를 늘어놓으면
 * 아이가 감으로 고르고, 골라 보니 빈 과목이면 앱을 닫는다.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color, LEVEL_COLOR, radius, space, SUBJECT_COLOR, SUBJECT_LABEL } from '../src/theme/tokens';
import { Badge, Button, Eyebrow, Row, Spacer, T } from '../src/theme/ui';
import { useApp } from '../src/store/useApp';
import { LEVEL_LABEL } from '../src/theme/tokens';
import type { SubjectKey } from '../src/types';

export default function IntroScreen() {
  const { subjects, settings, updateSettings } = useApp();
  const params = useLocalSearchParams<{ change?: string }>();
  const changing = params.change === '1';

  const [picked, setPicked] = useState<SubjectKey | null>(settings.activeSubject);
  const [saving, setSaving] = useState(false);

  const start = async () => {
    if (!picked) return;
    setSaving(true);
    await updateSettings({ activeSubject: picked });
    router.replace('/');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: color.bg }}
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.section }}
    >
      <Spacer h={space.xl} />
      <Eyebrow>예원 내신</Eyebrow>
      <T size="display" bold style={{ marginTop: space.sm }}>
        {changing ? '어느 과목으로 바꿀까요?' : '어느 과목부터 할까요?'}
      </T>
      <T size="caption" tone="muted" style={{ marginTop: space.sm, lineHeight: 20 }}>
        {changing
          ? '지금까지 푼 기록은 과목마다 따로 남아 있어요. 언제든 다시 바꿀 수 있어요.'
          : '하나만 골라 시작해요. 나중에 홈에서 언제든 바꿀 수 있어요.'}
      </T>

      <Spacer h={space.xl} />

      {subjects.map((s) => (
        <SubjectOption
          key={s.subject}
          subject={s.subject}
          common={s.common}
          mine={s.mine}
          level={s.progress.level}
          answered={s.progress.basic.answered + s.progress.applied.answered}
          selected={picked === s.subject}
          onPress={() => setPicked(s.subject)}
        />
      ))}

      <Spacer h={space.lg} />
      <Button
        label={picked ? SUBJECT_LABEL[picked] + ' 시작하기' : '과목을 골라 주세요'}
        onPress={start}
        disabled={!picked}
        loading={saving}
        full
      />

      {changing ? (
        <>
          <Spacer h={space.sm} />
          <Button label="취소" variant="ghost" onPress={() => router.back()} full />
        </>
      ) : null}

      <Spacer h={space.lg} />
      <T size="micro" tone="faint" style={{ lineHeight: 18 }}>
        문항이 0개인 과목도 고를 수 있어요. 유인물을 찍으면 그 과목에 쌓이기 시작해요.
      </T>
    </ScrollView>
  );
}

function SubjectOption({
  subject,
  common,
  mine,
  level,
  answered,
  selected,
  onPress,
}: {
  subject: SubjectKey;
  common: number;
  mine: number;
  level: 'basic' | 'applied' | 'advanced';
  answered: number;
  selected: boolean;
  onPress: () => void;
}) {
  const tint = SUBJECT_COLOR[subject];
  const total = common + mine;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        option,
        selected ? { borderColor: tint, borderWidth: 2, backgroundColor: tint + '0F' } : null,
        pressed ? { opacity: 0.8 } : null,
      ]}
    >
      <Row justify="space-between" align="center">
        <Row gap={space.md}>
          <View style={[dot, { backgroundColor: tint }]} />
          <View>
            <T size="title" bold>
              {SUBJECT_LABEL[subject]}
            </T>
            <T size="caption" tone="muted" style={{ marginTop: 2 }}>
              {total === 0
                ? '아직 문항이 없어요 — 찍으면서 시작해요'
                : '문항 ' + total + '개' + (mine > 0 ? ' (내 자료 ' + mine + ')' : '')}
            </T>
          </View>
        </Row>

        <Row gap={space.sm}>
          {answered > 0 ? <Badge label={LEVEL_LABEL[level]} tint={LEVEL_COLOR[level]} /> : null}
          <View style={[radio, selected ? { borderColor: tint, borderWidth: 7 } : null]} />
        </Row>
      </Row>
    </Pressable>
  );
}

const option = {
  backgroundColor: color.surface,
  borderRadius: radius.lg,
  borderWidth: 1,
  borderColor: color.line,
  padding: space.lg,
  marginBottom: space.md,
};

const dot = { width: 10, height: 10, borderRadius: 5 };

const radio = {
  width: 22,
  height: 22,
  borderRadius: radius.pill,
  borderWidth: 2,
  borderColor: color.lineStrong,
};
