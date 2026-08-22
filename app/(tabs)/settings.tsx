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

  const toggleSubject = (s: SubjectKey) => {
    const on = settings.enabledSubjects.includes(s);
    const next = on ? settings.enabledSubjects.filter((x) => x !== s) : [...settings.enabledSubjects, s];
    if (!next.length) return; // 과목을 전부 끄면 홈이 빈다
    void updateSettings({ enabledSubjects: next });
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

      <SectionTitle hint="v0.1은 과학 하나로 시작해요. 2주간 매일 찍는 습관이 붙으면 늘려요.">
        학습할 과목
      </SectionTitle>
      <Row wrap gap={space.sm}>
        {ALL_SUBJECTS.map((s) => (
          <Chip
            key={s}
            label={SUBJECT_LABEL[s]}
            selected={settings.enabledSubjects.includes(s)}
            tint={SUBJECT_COLOR[s]}
            onPress={() => toggleSubject(s)}
          />
        ))}
      </Row>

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

      {settings.ocrProvider === 'claude_vision' ? (
        <>
          <Spacer h={space.md} />
          <Card>
            <T size="caption" tone="muted" style={{ marginBottom: space.md }}>
              Anthropic API 키가 필요해요. 키는 이 기기의 보안 저장소에만 들어가요.
            </T>
            {!secureStorageAvailable ? (
              <T size="caption" tone="warn">
                {WEB_NOTICE}
              </T>
            ) : key ? (
              <Row justify="space-between">
                <T size="caption">{maskKey(key)}</T>
                <Button
                  label="지우기"
                  variant="ghost"
                  onPress={async () => {
                    await clearApiKey();
                    setKey(null);
                  }}
                />
              </Row>
            ) : (
              <>
                <Field value={keyInput} onChangeText={setKeyInput} placeholder="sk-ant-..." />
                <Spacer h={space.sm} />
                <Button
                  label="키 저장"
                  disabled={!keyInput.trim()}
                  onPress={async () => {
                    await setApiKey(keyInput);
                    setKeyInput('');
                    setKey(await getApiKey());
                  }}
                  full
                />
              </>
            )}
          </Card>
        </>
      ) : null}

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
              message: '첫 실행 때 넣은 과학 예시 문장과 문항을 지울까요? 직접 찍은 자료는 그대로 남아요.',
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
