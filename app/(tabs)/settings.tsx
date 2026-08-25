/**
 * 설정 (SPEC 10)
 *
 * 여기에는 "아직 확정 안 된 값"이 전부 모여 있다 (CLAUDE.md 마지막 절).
 * 시험 날짜, 과목, 읽기 정확도 기준은 하드코딩하지 않고 여기서 바꾼다.
 *
 * 그리고 부모 리포트가 나간다는 사실을 여기에 상시 표시한다 (규칙 8).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { router } from 'expo-router';
import { color, space, SUBJECT_COLOR, SUBJECT_LABEL } from '../../src/theme/tokens';
import { Badge, Button, Card, Chip, Divider, Eyebrow, Field, Row, Screen, SectionTitle, Spacer, T } from '../../src/theme/ui';
import { useApp } from '../../src/store/useApp';
import { confirmDestructive, notify } from '../../src/confirm';
import { clearApiKey, getApiKey, maskKey, secureStorageAvailable, setApiKey, WEB_NOTICE } from '../../src/secure';
import { deleteExam, nextExam, upsertExam } from '../../src/db/repo';
import { resetLearningData } from '../../src/db/client';
import { clearSeed } from '../../src/data/seed';
import { ymd } from '../../src/engine/spacedRepetition';
import { ALL_SUBJECTS } from '../../src/engine/sessionBuilder';
import type { SubjectKey } from '../../src/types';

export default function SettingsScreen() {
  const { settings, updateSettings, refresh, daysToExam, examLabel } = useApp();
  const [key, setKey] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [examDate, setExamDate] = useState('');
  const [examKind, setExamKind] = useState<'midterm' | 'final'>('midterm');
  const [examId, setExamId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setKey(await getApiKey());
    const e = await nextExam(ymd(new Date()));
    setExamId(e?.id ?? null);
    setExamDate(e?.date ?? '');
    setExamKind(e?.kind ?? 'midterm');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const needsKey = settings.ocrProvider === 'claude_vision' && !key && secureStorageAvailable;

  const saveKey = async () => {
    const v = keyInput.trim();
    // 형식만 본다. 진짜 유효한지는 첫 호출에서 드러난다 — 여기서 네트워크를 쓰지 않는다.
    if (!v.startsWith('sk-ant-')) {
      setKeyError('Anthropic 키는 sk-ant- 로 시작해요. 붙여넣기가 잘렸는지 확인해 주세요.');
      return;
    }
    setKeyError(null);
    await setApiKey(v);
    setKeyInput('');
    setKey(await getApiKey());
  };

  const saveExam = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
      notify('날짜 형식', '2026-06-24 처럼 적어 주세요.');
      return;
    }
    await upsertExam({ id: examId ?? undefined, kind: examKind, term: examDate.slice(0, 4) + '-1', date: examDate });
    await refresh();
    await load();
  };

  const removeExam = async () => {
    if (!examId) return;
    await deleteExam(examId);
    setExamId(null);
    setExamDate('');
    await refresh();
  };

  return (
    <Screen>
      {/* 규칙 8 — 숨기지 않는다 */}
      <Card tone="accent">
        <Row gap={space.sm} align="flex-start">
          <Badge label="알려드려요" tint={color.accent} />
          <T size="caption" style={{ flex: 1, lineHeight: 20 }}>
            주간 리포트가 매주 일요일 저녁 부모님께 이메일로 갑니다. 같은 리포트를 이 앱에서도 볼 수 있어요.
            등수나 다른 사람과의 비교는 들어가지 않아요.
          </T>
        </Row>
      </Card>

      <Spacer h={space.xl} />

      {/* 과목은 설정이 아니라 "지금 뭘 하는지"다. 고르는 곳은 홈과 인트로 한 군데뿐. */}
      <Card>
        <Row justify="space-between">
          <View>
            <T size="caption" tone="muted">
              지금 공부하는 과목
            </T>
            <T size="title" bold style={{ marginTop: space.xs }}>
              {settings.activeSubject ? SUBJECT_LABEL[settings.activeSubject] : '아직 안 골랐어요'}
            </T>
          </View>
          <Button label="바꾸기" variant="secondary" onPress={() => router.push('/intro?change=1')} />
        </Row>
      </Card>

      <Spacer h={space.xl} />
      <Divider />
      <Spacer h={space.lg} />

      <SectionTitle hint="예원학교는 각종학교라 일반 중학교 일정이 그대로 적용되지 않아요. 가정통신문을 보고 직접 넣어 주세요.">
        시험 일정
      </SectionTitle>
      <Card>
        {daysToExam !== null && daysToExam <= settings.examModeLeadDays ? (
          <>
            <Row gap={space.sm}>
              <Badge label={'D-' + daysToExam} tint={color.wrong} />
              <T size="caption" tone="muted">
                {examLabel} 대비 모드가 켜져 있어요
              </T>
            </Row>
            <Spacer h={space.md} />
          </>
        ) : null}

        <Row gap={space.sm} style={{ marginBottom: space.md }}>
          <Chip label="중간고사" selected={examKind === 'midterm'} onPress={() => setExamKind('midterm')} />
          <Chip label="기말고사" selected={examKind === 'final'} onPress={() => setExamKind('final')} />
        </Row>

        <Field value={examDate} onChangeText={setExamDate} placeholder="2026-06-24" />

        <Spacer h={space.md} />
        <Row gap={space.sm}>
          <Button label="저장" onPress={saveExam} style={{ flex: 1 }} />
          {examId ? <Button label="지우기" variant="ghost" onPress={removeExam} /> : null}
        </Row>

        <Spacer h={space.md} />
        <T size="micro" tone="faint">
          시험 {settings.examModeLeadDays}일 전이 되면 홈이 D-day 중심으로 바뀌어요.
        </T>
      </Card>

      <Spacer h={space.xl} />
      <Divider />
      <Spacer h={space.lg} />

      <SectionTitle hint="직접 입력은 네트워크 없이도 돼요. 지하철에서도 쓸 수 있게 이게 기본값이에요.">
        읽기 방식
      </SectionTitle>
      <Row gap={space.sm} wrap>
        <Chip label="직접 입력" selected={settings.ocrProvider === 'manual'} onPress={() => void updateSettings({ ocrProvider: 'manual' })} />
        <Chip
          label="Claude로 자동 읽기"
          selected={settings.ocrProvider === 'claude_vision'}
          onPress={() => void updateSettings({ ocrProvider: 'claude_vision' })}
        />
      </Row>

      <Spacer h={space.lg} />

      {/* API 키는 항상 보이게 둔다. 읽기 방식을 먼저 바꿔야만 나타나면 아무도 못 찾는다. */}
      <Card tone={needsKey ? 'warn' : 'surface'}>
        <Row justify="space-between">
          <T size="body" bold>
            Anthropic API 키
          </T>
          {key ? <Badge label="연결됨" tint={color.correct} /> : null}
        </Row>
        <T size="caption" tone="muted" style={{ marginTop: space.xs, lineHeight: 19 }}>
          "Claude로 자동 읽기"에만 필요해요. 키는 이 기기의 보안 저장소에만 저장되고,
          문제은행이나 서버로는 절대 나가지 않아요.
        </T>

        <Spacer h={space.md} />

        {!secureStorageAvailable ? (
          <T size="caption" tone="warn">
            {WEB_NOTICE}
          </T>
        ) : key ? (
          <Row justify="space-between">
            <T size="body">{maskKey(key)}</T>
            <Button
              label="지우기"
              variant="ghost"
              onPress={async () => {
                await clearApiKey();
                setKey(null);
                if (settings.ocrProvider === 'claude_vision') await updateSettings({ ocrProvider: 'manual' });
              }}
            />
          </Row>
        ) : (
          <>
            <Field
              value={keyInput}
              onChangeText={setKeyInput}
              placeholder="sk-ant-..."
              state={keyError ? 'wrong' : 'idle'}
            />
            {keyError ? (
              <T size="caption" tone="wrong" style={{ marginTop: space.sm }}>
                {keyError}
              </T>
            ) : null}
            <Spacer h={space.sm} />
            <Button label="키 저장" disabled={!keyInput.trim()} onPress={saveKey} full />
            <T size="micro" tone="faint" style={{ marginTop: space.sm }}>
              console.anthropic.com 에서 발급받은 키를 붙여넣어요.
            </T>
          </>
        )}

        {needsKey ? (
          <>
            <Spacer h={space.md} />
            <T size="caption" tone="warn">
              "Claude로 자동 읽기"가 켜져 있는데 키가 없어요. 지금은 직접 입력으로 돌아가요.
            </T>
          </>
        ) : null}
      </Card>

      <Spacer h={space.lg} />

      <Card>
        <Row justify="space-between">
          <View style={{ flex: 1, paddingRight: space.lg }}>
            <T size="body">4지선다도 만들기</T>
            <T size="caption" tone="muted" style={{ marginTop: space.xs }}>
              한 장에서 참 진술 4개가 나와야 만들어져요. 근거 없는 선택지는 만들지 않아요.
            </T>
          </View>
          <Switch
            value={settings.generateChoices}
            onValueChange={(v) => void updateSettings({ generateChoices: v })}
            trackColor={{ true: color.accent, false: color.lineStrong }}
          />
        </Row>
      </Card>

      <Spacer h={space.lg} />

      <Card>
        <T size="body">읽기 정확도 기준</T>
        <T size="caption" tone="muted" style={{ marginTop: space.xs, marginBottom: space.md }}>
          이 값보다 낮게 읽힌 자료만 검수로 와요. 검수가 하루 2~3건을 넘으면 낮춰요.
        </T>
        <Row gap={space.sm} wrap>
          {[0.7, 0.8, 0.85, 0.9].map((v) => (
            <Chip
              key={v}
              label={Math.round(v * 100) + '%'}
              selected={Math.abs(settings.ocrReviewThreshold - v) < 0.001}
              onPress={() => void updateSettings({ ocrReviewThreshold: v })}
            />
          ))}
        </Row>
      </Card>

      <Spacer h={space.xl} />
      <Divider />
      <Spacer h={space.lg} />

      <SectionTitle>데이터</SectionTitle>
      <Card>
        <T size="caption" tone="muted" style={{ lineHeight: 20 }}>
          찍은 사진 원본은 이 기기 안에만 있어요. 서버로 올라가지 않아요.
          문제은행에는 개념 문장과 만들어진 문항만 저장돼요.
        </T>

        <Spacer h={space.lg} />
        <Button label="검수 큐 열기" variant="secondary" onPress={() => router.push('/review')} full />

        <Spacer h={space.sm} />
        <Button
          label="예시 데이터 지우기"
          variant="ghost"
          onPress={() =>
            confirmDestructive({
              title: '예시 데이터 지우기',
              message: '첫 실행 때 넣은 다섯 과목의 예시 문장과 문항을 지울까요? 직접 찍은 자료는 그대로 남아요.',
              confirmLabel: '지우기',
              onConfirm: async () => {
                await clearSeed();
                await refresh();
              },
            })
          }
          full
        />

        <Spacer h={space.sm} />
        <Button
          label="학습 기록 전부 지우기"
          variant="danger"
          onPress={() =>
            confirmDestructive({
              title: '학습 기록 지우기',
              message: '푼 기록, 숙달도, 리포트가 모두 지워져요. 되돌릴 수 없어요.',
              confirmLabel: '지우기',
              onConfirm: async () => {
                await resetLearningData();
                await refresh();
              },
            })
          }
          full
        />
      </Card>

      <Spacer h={space.xl} />
      <Eyebrow tint={color.textFaint}>예원 내신 v0.1</Eyebrow>
      <T size="micro" tone="faint" style={{ marginTop: space.xs }}>
        오늘 배운 걸 오늘 문제로 만든다. 시험 때 그게 그대로 나온다.
      </T>
    </Screen>
  );
}
