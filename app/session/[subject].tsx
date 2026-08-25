/**
 * 학습 세션 (SPEC 10)
 *
 * 화면에 남는 것: 지금 문항 하나, 남은 개수, 채점 결과.
 * 무한 스크롤 목록을 만들지 않는다 (CLAUDE.md 규칙 6).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { gradeFeedback, tapFeedback } from '../../src/haptics';
import {
  CAUSE_LABEL,
  color,
  motion,
  radius,
  space,

  SUBJECT_COLOR,
  SUBJECT_LABEL,
} from '../../src/theme/tokens';
import { Badge, Button, Card, Divider, Empty, Eyebrow, Field, Row, Spacer, StepDots, T } from '../../src/theme/ui';
import { useSession, type DeepState } from '../../src/store/useSession';
import type { Choice, ItemFormat, SubjectKey } from '../../src/types';

/** 답 칸이 무엇을 받는 칸인지 말해 준다. 유형마다 적는 것이 다르다. */
const ANSWER_HINT: Partial<Record<ItemFormat, string>> = {
  blank: '괄호에 들어갈 말',
  short: '답',
  step: '푼 과정과 답을 적어요',
};

export default function SessionScreen() {
  const params = useLocalSearchParams<{ subject: string; clinic?: string; dte?: string }>();
  const subject = params.subject as SubjectKey;
  const navigation = useNavigation();

  const s = useSession();
  const [typed, setTyped] = useState('');

  useEffect(() => {
    void s.start(subject, {
      clinicOnly: params.clinic === '1',
      daysToExam: params.dte ? Number(params.dte) : null,
    });
    return () => s.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject]);

  useEffect(() => {
    navigation.setOptions({ title: SUBJECT_LABEL[subject] ?? '학습' });
  }, [navigation, subject]);

  useEffect(() => {
    if (!s.finished) return;
    void s.finish().then(() =>
      router.replace({
        pathname: '/session/done',
        params: {
          subject,
          correct: String(s.totals.correct),
          answered: String(s.totals.answered),
          sec: String(s.totals.elapsedSec),
          note: s.ladderNote ?? '',
          deferred: String(s.deferredItemIds.length),
        },
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.finished]);

  const stage = s.stages[s.stageIndex];
  const item = stage?.items[s.itemIndex] ?? null;
  const card = !stage?.items.length ? stage?.cards[s.itemIndex] : null;

  const remaining = useMemo(
    () => s.stages.slice(s.stageIndex).reduce((a, st, i) => a + (i === 0 ? st.items.length - s.itemIndex : st.items.length), 0),
    [s.stages, s.stageIndex, s.itemIndex],
  );

  if (s.loading) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg, padding: space.lg }}>
        <T tone="muted">오늘 분량을 고르는 중…</T>
      </View>
    );
  }

  if (!s.stages.length) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg, padding: space.lg }}>
        <Spacer h={space.xl} />
        <Empty
          title="아직 풀 문제가 없어요"
          body="오늘 배운 유인물을 찍어두면 내일 이 자리에 문제가 나와요."
          action={{ label: '유인물 찍기', onPress: () => router.replace('/capture') }}
        />
      </View>
    );
  }

  /* ── 개념카드 스와이프 단계 ── */
  if (card) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg, padding: space.lg }}>
        <StageHeader label={stage.label} subject={subject} index={s.itemIndex} total={stage.cards.length} />
        <Spacer h={space.xl} />
        <Card style={{ flex: 1, justifyContent: 'center' }}>
          <T size="stem" center>
            {card.text}
          </T>
        </Card>
        <Spacer />
        <Button
          label={
            s.itemIndex < stage.cards.length - 1
              ? '다음 카드'
              : s.stages[s.stageIndex + 1]
                ? '문제 풀러 가기'
                : '오늘 분량 끝내기'
          }
          onPress={() => {
            if (s.itemIndex < stage.cards.length - 1) {
              useSession.setState({ itemIndex: s.itemIndex + 1 });
            } else if (s.stages[s.stageIndex + 1]) {
              useSession.setState({ stageIndex: s.stageIndex + 1, itemIndex: 0, itemStartedAt: Date.now() });
            } else {
              // 개념카드가 마지막 단계였다 — 문항이 아직 없는 과목
              useSession.setState({ finished: true });
            }
          }}
          full
        />
      </View>
    );
  }

  if (!item) return null;

  const isMc = item.format === 'mc_correct' || item.format === 'mc_incorrect';
  // 과목이 다섯이 되면서 괄호넣기 말고도 단답(short)·서술형(step)이 세션에 나온다.
  // 셋을 같은 한 줄짜리 칸에 "괄호에 들어갈 말"로 받으면, 서술형에서 무엇을 적어야
  // 하는지 알 수 없고 줄이 넘어가면 앞이 안 보인다.
  const isEssay = item.format === 'step';
  const answerHint = isEssay ? ANSWER_HINT.step : (ANSWER_HINT[item.format] ?? ANSWER_HINT.short);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: color.bg }}
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.section }}
      keyboardShouldPersistTaps="handled"
    >
      <StageHeader label={stage.label} subject={subject} index={s.itemIndex} total={stage.items.length} remaining={remaining} />

      {s.ladderNote ? (
        <>
          <Spacer h={space.md} />
          <Card tone="accent">
            <T size="caption">{s.ladderNote}</T>
          </Card>
        </>
      ) : null}

      <Spacer h={space.xl} />

      <Card>
        <T size="stem">{item.stem}</T>
      </Card>

      <Spacer />

      {isMc ? (
        <ChoiceList
          choices={item.choices ?? []}
          answerId={item.answer}
          locked={!!s.feedback}
          onPick={(id) => {
            tapFeedback();
            void s.submitChoice(id);
          }}
        />
      ) : (
        <Field
          key={item.id}
          value={typed}
          onChangeText={setTyped}
          placeholder={answerHint}
          multiline={isEssay}
          autoFocus
          state={s.feedback ? (s.feedback.correct ? 'correct' : 'wrong') : 'idle'}
          onSubmitEditing={isEssay ? undefined : () => void s.submitBlank(typed)}
        />
      )}

      <Spacer />

      {s.feedback ? (
        <Feedback
          correct={s.feedback.correct}
          explanation={s.feedback.explanation}
          /* 신호가 약한 추정을 단정해서 보여주지 않는다 (SPEC 5) */
          cause={s.feedback.causeConfidence >= 0.6 ? s.feedback.cause : null}
          steps={s.feedback.steps}
          deep={s.deep}
          onAskDeep={() => void s.askDeep()}
          onNext={() => {
            setTyped('');
            s.next();
          }}
        />
      ) : (
        <Row gap={space.sm}>
          {!isMc ? (
            <Button label="채점하기" onPress={() => void s.submitBlank(typed)} disabled={!typed.trim()} style={{ flex: 1 }} />
          ) : null}
          <Button label="모르겠어요" variant="ghost" onPress={() => void s.skip()} />
        </Row>
      )}
    </ScrollView>
  );
}

/* ─────────────────── 부품 ─────────────────── */

function StageHeader({
  label,
  subject,
  index,
  total,
  remaining,
}: {
  label: string;
  subject: SubjectKey;
  index: number;
  total: number;
  remaining?: number;
}) {
  return (
    <View>
      <Row justify="space-between">
        <Eyebrow tint={SUBJECT_COLOR[subject]}>{label}</Eyebrow>
        <T size="micro" tone="faint">
          {remaining !== undefined ? '남은 문항 ' + remaining + '개' : index + 1 + ' / ' + total}
        </T>
      </Row>
      <Spacer h={space.sm} />
      <StepDots total={total} current={index} />
    </View>
  );
}

function ChoiceList({
  choices,
  answerId,
  locked,
  onPick,
}: {
  choices: Choice[];
  answerId: string;
  locked: boolean;
  onPick: (id: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <View>
      {choices.map((c, i) => {
        const isAnswer = c.id === answerId;
        const isPicked = c.id === picked;
        const tone = !locked
          ? null
          : isAnswer
            ? { borderColor: color.correct, backgroundColor: color.correctSoft }
            : isPicked
              ? { borderColor: color.wrong, backgroundColor: color.wrongSoft }
              : null;

        return (
          <Pressable
            key={c.id}
            disabled={locked}
            onPress={() => {
              setPicked(c.id);
              onPick(c.id);
            }}
            style={({ pressed }) => [
              choiceStyle,
              tone,
              pressed && !locked ? { opacity: 0.7 } : null,
            ]}
          >
            <Row align="flex-start" gap={space.md}>
              <T size="body" tone="muted" bold>
                {['①', '②', '③', '④', '⑤'][i] ?? String(i + 1)}
              </T>
              <T size="body" style={{ flex: 1, lineHeight: 22 }}>
                {c.text}
              </T>
            </Row>
          </Pressable>
        );
      })}
    </View>
  );
}

const choiceStyle = {
  borderWidth: 1,
  borderColor: color.line,
  backgroundColor: color.surface,
  borderRadius: radius.md,
  padding: space.lg,
  marginBottom: space.sm,
};

/** 채점 스탬프 — 이 앱의 시그니처 모션은 여기 하나뿐이다 (SPEC 9) */
function Feedback({
  correct,
  explanation,
  cause,
  steps,
  deep,
  onAskDeep,
  onNext,
}: {
  correct: boolean;
  explanation: string;
  cause: string | null;
  steps: string[];
  deep: DeepState;
  onAskDeep: () => void;
  onNext: () => void;
}) {
  const scale = useRef(new Animated.Value(0.4)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    gradeFeedback(correct);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 5, tension: 90 }),
      Animated.timing(rotate, { toValue: 1, duration: motion.stamp, useNativeDriver: true }),
    ]).start();
  }, [correct, scale, rotate]);

  const tint = correct ? color.correct : color.wrong;

  return (
    <Card tone={correct ? 'correct' : 'wrong'}>
      <Row gap={space.md} align="flex-start">
        <Animated.View
          style={[
            stampStyle,
            {
              borderColor: tint,
              transform: [
                { scale },
                { rotate: rotate.interpolate({ inputRange: [0, 1], outputRange: ['24deg', '-10deg'] }) },
              ],
            },
          ]}
        >
          <T size="body" bold style={{ color: tint }}>
            {correct ? '정답' : '오답'}
          </T>
        </Animated.View>

        <View style={{ flex: 1 }}>
          {/* Row 로 감싸지 않으면 배지가 카드 폭 전체로 늘어나 원인 라벨이 아니라 띠로 보인다 */}
          {cause ? (
            <Row>
              <Badge label={CAUSE_LABEL[cause as keyof typeof CAUSE_LABEL] ?? cause} tint={tint} />
            </Row>
          ) : null}
          <T size="body" style={{ marginTop: cause ? space.sm : 0, lineHeight: 22 }}>
            {explanation}
          </T>
        </View>
      </Row>

      {/* 계산 과정. 답만 주면 아이는 왜 그렇게 되는지 모른다.
          한 줄짜리는 그 문항이 나온 개념 문장이라 다르게 이름 붙인다. */}
      {steps.length > 0 ? (
        <>
          <Spacer h={space.lg} />
          <Divider />
          <Spacer h={space.md} />
          <T size="micro" tone="faint">
            {steps.length > 1 ? '풀이' : '이 문장에서 나왔어요'}
          </T>
          {steps.map((line, i) => (
            <Row key={i} gap={space.sm} align="flex-start" style={{ marginTop: space.sm }}>
              {steps.length > 1 ? (
                <T size="caption" tone="faint" style={{ minWidth: 16 }}>
                  {i + 1}
                </T>
              ) : null}
              <T size="caption" style={{ flex: 1, lineHeight: 20 }}>
                {line}
              </T>
            </Row>
          ))}
        </>
      ) : null}

      <Spacer h={space.lg} />
      <Divider />
      <Spacer h={space.md} />

      {/* 더 알아보기 — 눌렀을 때만 부른다.
          자동으로 띄우면 돈이 새고, 무엇보다 아이가 안 읽는다.
          키가 없거나 실패하면 조용히 사라진다. 세션은 그대로 끝까지 돈다 (규칙 5·6). */}
      <DeepPanel state={deep} onAsk={onAskDeep} correct={correct} />

      <Button label="다음" onPress={onNext} full />
    </Card>
  );
}

/** "왜 내 답이 아닌지" — 미리 써 둔 풀이가 답하지 못하는 것 */
function DeepPanel({ state, onAsk, correct }: { state: DeepState; onAsk: () => void; correct: boolean }) {
  if (state.kind === 'unavailable') return null; // 조용히 없던 일이 된다

  if (state.kind === 'idle') {
    return (
      <>
        <Button
          label={correct ? '헷갈리기 쉬운 곳 보기' : '내 답이 왜 아닌지 보기'}
          variant="secondary"
          onPress={onAsk}
          full
        />
        <Spacer h={space.sm} />
      </>
    );
  }

  if (state.kind === 'loading') {
    return (
      <>
        <Button label="찾아보는 중…" variant="secondary" onPress={() => {}} loading full />
        <Spacer h={space.sm} />
      </>
    );
  }

  const v = state.value;
  return (
    <>
      <View style={{ marginBottom: space.md }}>
        {/* 근거가 모자라면 단정하지 않는다. 그럴듯한 해설이 틀린 해설보다 나쁘다. */}
        {v.uncertain ? (
          <Row style={{ marginBottom: space.sm }}>
            <Badge label="확실하지 않아요" tint={color.warn} />
          </Row>
        ) : null}

        <T size="body" style={{ lineHeight: 22 }}>
          {v.why}
        </T>

        <T size="body" style={{ marginTop: space.md, lineHeight: 22 }}>
          {v.gap}
        </T>

        {v.related.length ? (
          <>
            <Spacer h={space.md} />
            <T size="micro" tone="faint">
              같이 보면 좋아요
            </T>
            {v.related.map((r) => (
              <View key={r.term + r.sentence} style={{ marginTop: space.sm }}>
                <T size="caption" bold>
                  {r.term}
                </T>
                <T size="caption" tone="muted" style={{ marginTop: 2, lineHeight: 19 }}>
                  {r.sentence}
                </T>
              </View>
            ))}
          </>
        ) : null}

        <T size="caption" tone="muted" style={{ marginTop: space.md, lineHeight: 19 }}>
          {v.nextStep}
        </T>
      </View>
      <Divider />
      <Spacer h={space.md} />
    </>
  );
}

const stampStyle = {
  width: 64,
  height: 64,
  borderRadius: radius.pill,
  borderWidth: 3,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  backgroundColor: color.surface,
};
