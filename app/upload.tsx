/**
 * 문제집·기출 업로드 (SPEC 8 / 12)
 *
 * 캡처 탭이 "오늘 배운 것을 찍는" 3분 루틴이라면, 이 화면은 "책 한 권을 넣는" 다른 일이다.
 * 빈도도 목적도 달라서 탭에 두지 않고 별도 화면으로 뺐다.
 *
 * ⚠ 규칙 1 — 앱은 어디서도 크롤링하지 않는다. 사용자가 직접 고른 파일만 들어온다.
 * ⚠ 규칙 2·9 — 원본은 이 기기에만 남는다. DB에는 개념카드와 우리가 만든 문항만 저장된다.
 *   문제집은 저작물이라 문항을 그대로 옮기지 않는다. 인식 프롬프트가 개념만 뽑도록 갈라져 있다
 *   (`src/ocr/claudeVision.ts` 의 SYSTEM_WORKBOOK).
 */
import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { router, Stack } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { color, radius, space, SUBJECT_COLOR, SUBJECT_LABEL } from '../src/theme/tokens';
import { Badge, Button, Card, Chip, Divider, Row, Screen, SectionTitle, Spacer, T } from '../src/theme/ui';
import { useApp } from '../src/store/useApp';
import { ingestCapture } from '../src/ingest/pipeline';
import { ALL_SUBJECTS } from '../src/engine/sessionBuilder';
import type { Capture, SubjectKey } from '../src/types';

/** 이 화면이 받는 자료는 둘뿐이다. 유인물·필기는 캡처 탭이 맡는다. */
const KIND: Array<{ key: Capture['sourceType']; label: string; hint: string }> = [
  { key: 'workbook', label: '문제집', hint: '푼 범위만 올리면 그 범위 개념이 정리돼요.' },
  { key: 'past_exam', label: '기출', hint: '유형과 난이도 분석에 쓰여요.' },
];

/**
 * 파일 크기 상한.
 *
 * 문제집 한 권을 통째로 올리면 인식 비용이 크고, 무엇보다 "오늘 배운 범위"라는
 * 이 앱의 루프와 맞지 않는다. 한 단원 분량이 대체로 여기 들어온다.
 */
const MAX_BYTES = 12 * 1024 * 1024;

type Phase = 'pick' | 'label' | 'working' | 'done';

interface Picked {
  uri: string;
  name: string;
  size: number | null;
}

export default function UploadScreen() {
  const { settings, refresh } = useApp();

  const [phase, setPhase] = useState<Phase>('pick');
  const [file, setFile] = useState<Picked | null>(null);
  // 과학 하나만 돌리던 때의 기본값이 남아 있었다. 지금 공부하는 과목을 따르고,
  // 아직 아무것도 안 골랐을 때만 첫 과목으로 떨어진다.
  const [subject, setSubject] = useState<SubjectKey>(settings.activeSubject ?? ALL_SUBJECTS[0]);
  const [sourceType, setSourceType] = useState<Capture['sourceType']>('workbook');
  const [result, setResult] = useState<{ cards: number; items: number; note: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canRead = settings.ocrProvider === 'claude_vision';

  const pick = async () => {
    setError(null);
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (r.canceled || !r.assets?.[0]) return;

      const a = r.assets[0];
      if (a.size != null && a.size > MAX_BYTES) {
        setError(
          '파일이 너무 커요 (' + mb(a.size) + 'MB). ' +
            mb(MAX_BYTES) + 'MB 아래로, 이번에 공부한 범위만 잘라서 올려 주세요.',
        );
        return;
      }

      setFile({ uri: await persist(a.uri, a.name), name: a.name, size: a.size ?? null });
      setPhase('label');
    } catch (e) {
      setError('파일을 열지 못했어요: ' + String(e));
    }
  };

  const save = async () => {
    if (!file) return;
    setError(null);
    setPhase('working');
    try {
      const r = await ingestCapture({
        localUri: file.uri,
        subject,
        sourceType,
        provider: settings.ocrProvider,
        generateChoices: settings.generateChoices,
      });
      setResult({ cards: r.conceptCardCount, items: r.itemCount, note: r.needsReviewReason ?? r.providerNote });
      setPhase('done');
      await refresh();
    } catch (e) {
      setError(String(e));
      setPhase('label');
    }
  };

  const again = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setPhase('pick');
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: '문제집 올리기' }} />

      {/* ── 다 됐을 때 ── */}
      {phase === 'done' && result ? (
        <>
          <Spacer h={space.xl} />
          <Card tone="correct">
            <T size="title" bold>정리했어요</T>
            <T size="caption" tone="muted" style={{ marginTop: space.sm, lineHeight: 20 }}>
              개념카드 {result.cards}장 · 문항 {result.items}개를 만들었어요.
              다음 세션의 '내 자료' 단계에 들어가요.
            </T>
            {result.note ? (
              <T size="caption" tone="muted" style={{ marginTop: space.sm }}>
                {result.note}
              </T>
            ) : null}
          </Card>
          <Spacer />
          <Button label="한 권 더 올리기" onPress={again} full />
          <Spacer h={space.sm} />
          <Button label="홈으로" variant="secondary" onPress={() => router.replace('/')} full />
        </>
      ) : (
        <>
          {/* ── 무엇을 올리는지 ── */}
          <SectionTitle hint="PDF 또는 사진. 원본은 이 기기에만 저장돼요.">어떤 자료예요?</SectionTitle>
          <Row wrap gap={space.sm}>
            {KIND.map((k) => (
              <Chip
                key={k.key}
                label={k.label}
                selected={sourceType === k.key}
                onPress={() => setSourceType(k.key)}
              />
            ))}
          </Row>
          <T size="micro" tone="faint" style={{ marginTop: space.sm }}>
            {KIND.find((k) => k.key === sourceType)?.hint}
          </T>

          <Spacer h={space.lg} />

          <SectionTitle>어느 과목이에요?</SectionTitle>
          <Row wrap gap={space.sm}>
            {ALL_SUBJECTS.map((s) => (
              <Chip
                key={s}
                label={SUBJECT_LABEL[s]}
                selected={subject === s}
                tint={SUBJECT_COLOR[s]}
                onPress={() => setSubject(s)}
              />
            ))}
          </Row>

          <Spacer h={space.xl} />
          <Divider />
          <Spacer h={space.lg} />

          {/* ── 파일 ── */}
          {file ? (
            <Card>
              <Row justify="space-between" align="flex-start">
                <View style={{ flex: 1, paddingRight: space.md }}>
                  <T size="body" numberOfLines={2}>{file.name}</T>
                  {file.size != null ? (
                    <T size="micro" tone="faint" style={{ marginTop: space.xs }}>
                      {mb(file.size)}MB
                    </T>
                  ) : null}
                </View>
                <Button label="바꾸기" variant="ghost" onPress={pick} />
              </Row>
            </Card>
          ) : (
            <View style={dropZone}>
              <T size="caption" tone="muted" center style={{ marginBottom: space.md, lineHeight: 20 }}>
                PDF 한 개 또는 사진 한 장을 골라요.{'\n'}
                이번에 공부한 범위만 잘라서 올리면 정리가 훨씬 촘촘해져요.
              </T>
              <Button label="파일 고르기" onPress={pick} />
            </View>
          )}

          {/* ── 읽기 방식 경고 ── */}
          {!canRead ? (
            <>
              <Spacer h={space.lg} />
              <Card tone="warn">
                <Row gap={space.sm} align="flex-start">
                  <Badge label="확인" tint={color.warn} />
                  <T size="caption" style={{ flex: 1, lineHeight: 19 }}>
                    지금은 '직접 입력'으로 되어 있어요. PDF는 직접 옮겨 적을 수 없으니
                    설정에서 'Claude로 자동 읽기'를 켜고 API 키를 넣어 주세요.
                  </T>
                </Row>
                <Spacer h={space.md} />
                <Button label="설정 열기" variant="secondary" onPress={() => router.push('/settings')} full />
              </Card>
            </>
          ) : null}

          {error ? (
            <T size="caption" tone="wrong" style={{ marginTop: space.lg, lineHeight: 19 }}>
              {error}
            </T>
          ) : null}

          <Spacer h={space.xl} />
          <Button
            label="올리고 정리하기"
            onPress={save}
            loading={phase === 'working'}
            disabled={!file || !canRead}
            full
          />

          <Spacer h={space.lg} />
          <T size="micro" tone="faint" style={{ lineHeight: 18 }}>
            문제집은 저작물이라 문항을 그대로 옮기지 않아요. 무엇을 묻는 문제였는지만
            개념으로 정리하고, 문제는 그 개념으로 새로 만들어요. 원본 파일은 이 기기에만 있어요.
          </T>
        </>
      )}
    </Screen>
  );
}

const mb = (b: number) => (b / 1024 / 1024).toFixed(1);

/**
 * 고른 파일을 기기 문서 폴더로 옮긴다. 서버로 올리지 않는다 (규칙 2·9).
 *
 * 웹에는 documentDirectory 가 없다. 웹은 화면 확인용이라 blob URL 을 그대로 쓰고,
 * 새로고침하면 사라진다는 사실을 감추지 않는다.
 */
async function persist(uri: string, name: string): Promise<string> {
  if (Platform.OS === 'web' || !FileSystem.documentDirectory) return uri;

  const dir = FileSystem.documentDirectory + 'uploads/';
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  // 확장자를 살려야 인식기가 PDF인지 이미지인지 구분한다 (claudeVision.isPdf)
  const ext = name.split('.').pop()?.toLowerCase() || 'pdf';
  const dest = dir + Date.now() + '.' + ext;
  await FileSystem.copyAsync({ from: uri, to: dest });
  return dest;
}

const dropZone = {
  borderWidth: 1,
  borderColor: color.lineStrong,
  borderStyle: 'dashed' as const,
  borderRadius: radius.lg,
  padding: space.xl,
  alignItems: 'center' as const,
};
