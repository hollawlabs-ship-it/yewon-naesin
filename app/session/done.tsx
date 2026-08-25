/**
 * 세션 완료 (SPEC 10)
 *
 * "오늘 분량이 끝나면 끝난 화면을 보여준다" (CLAUDE.md 규칙 6).
 * 여기서 다음 문제로 이어지는 버튼을 만들지 않는다. 끝은 끝이어야 습관이 붙는다.
 */
import React from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { color, space, SUBJECT_COLOR, SUBJECT_LABEL } from '../../src/theme/tokens';
import { Button, Card, Divider, Eyebrow, Row, Spacer, T } from '../../src/theme/ui';
import type { SubjectKey } from '../../src/types';

export default function DoneScreen() {
  const p = useLocalSearchParams<{
    subject: string;
    correct: string;
    answered: string;
    sec: string;
    note?: string;
    deferred?: string;
  }>();

  const subject = p.subject as SubjectKey;
  const correct = Number(p.correct ?? 0);
  const answered = Number(p.answered ?? 0);
  const minutes = Math.max(1, Math.round(Number(p.sec ?? 0) / 60));
  const deferred = Number(p.deferred ?? 0);
  const rate = answered ? Math.round((correct / answered) * 100) : 0;
  const tint = SUBJECT_COLOR[subject] ?? color.accent;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space.lg, justifyContent: 'center' }}>
      <Eyebrow tint={tint}>{SUBJECT_LABEL[subject] ?? ''} 완료</Eyebrow>

      <T size="display" bold style={{ marginTop: space.sm }}>
        오늘 분량 끝
      </T>

      <Spacer h={space.xl} />

      <Card>
        <Row justify="space-between">
          <Metric label="맞힌 문항" value={correct + ' / ' + answered} />
          <Metric label="정답률" value={rate + '%'} />
          <Metric label="걸린 시간" value={minutes + '분'} />
        </Row>

        {p.note ? (
          <>
            <Spacer h={space.lg} />
            <Divider />
            <Spacer h={space.md} />
            <T size="caption" tone="muted">
              {p.note}
            </T>
          </>
        ) : null}

        {deferred > 0 ? (
          <>
            <Spacer h={space.md} />
            {/* 전에는 "심화 N문항"이라고 못박았다. 이제 기초 관문에서도 세션이 끝나므로
                남는 문항에 응용이 섞인다. 화면이 아는 것보다 더 말하지 않는다. */}
            <T size="caption" tone="muted">
              남은 {deferred}문항은 "내일 도전"으로 저장했어요.
            </T>
          </>
        ) : null}
      </Card>

      <Spacer h={space.xl} />

      <T size="caption" tone="muted">
        {answered === 0
          ? '오늘은 넘어가도 괜찮아요.'
          : rate >= 80
            ? '틀린 문항은 내일 다시 나와요.'
            : '틀린 문항은 1일 뒤에 다시 나와요. 개념카드부터 한 번 더 봐요.'}
      </T>

      <Spacer h={space.xl} />
      <Button label="홈으로" onPress={() => router.replace('/')} full />
      <Spacer h={space.sm} />
      <Button label="오늘 배운 것 찍어두기" variant="ghost" onPress={() => router.replace('/capture')} full />
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <T size="micro" tone="faint">
        {label}
      </T>
      <T size="title" bold style={{ marginTop: space.xs }}>
        {value}
      </T>
    </View>
  );
}
