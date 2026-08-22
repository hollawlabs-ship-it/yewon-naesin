/**
 * 검수 큐 (SPEC 8)
 *
 * OCR 신뢰도 0.85 미만인 것만 여기 온다. 하루 2~3건을 넘기면 앱을 안 쓰게 되므로
 * 설정에서 임계값을 낮출 수 있게 해 두었다.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { router } from 'expo-router';
import { color, space, SUBJECT_LABEL } from '../src/theme/tokens';
import { Badge, Button, Card, Divider, Empty, Eyebrow, Field, Row, Screen, Spacer, T } from '../src/theme/ui';
import { listReviewQueue, setCaptureStatus } from '../src/db/repo';
import { reingestCorrected } from '../src/ingest/pipeline';
import { useApp } from '../src/store/useApp';
import type { Capture } from '../src/types';

export default function ReviewScreen() {
  const { refresh, settings } = useApp();
  const [queue, setQueue] = useState<Capture[]>([]);
  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);

  const load = useCallback(async () => {
    const q = await listReviewQueue();
    setQueue(q);
    setIndex(0);
    setText(q[0]?.ocrText ?? '');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const current = queue[index];

  const advance = async (msg: string | null) => {
    setLastResult(msg);
    const next = index + 1;
    await refresh();
    if (next >= queue.length) {
      await load();
    } else {
      setIndex(next);
      setText(queue[next]?.ocrText ?? '');
    }
  };

  const accept = async () => {
    if (!current) return;
    setBusy(true);
    try {
      const r = await reingestCorrected(current.id, {
        subject: current.subject,
        sourceType: current.sourceType,
        text,
        generateChoices: settings.generateChoices,
      });
      await advance('개념카드 ' + r.conceptCardCount + '장 · 문항 ' + r.itemCount + '개를 만들었어요.');
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    if (!current) return;
    setBusy(true);
    try {
      // 캡처는 지우지 않는다. 사진은 남기고 문제은행에만 넣지 않는다.
      await setCaptureStatus(current.id, 'ocr_done');
      await advance('이 장은 문제로 만들지 않았어요. 사진은 그대로 있어요.');
    } finally {
      setBusy(false);
    }
  };

  if (!current) {
    return (
      <Screen>
        <Spacer h={space.xl} />
        <Empty
          title="확인할 게 없어요"
          body={lastResult ?? '글씨를 확실히 못 읽은 자료만 여기로 와요.'}
          action={{ label: '홈으로', onPress: () => router.replace('/') }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Row justify="space-between">
        <Eyebrow tint={color.warn}>확인이 필요해요</Eyebrow>
        <T size="micro" tone="faint">
          {index + 1} / {queue.length}
        </T>
      </Row>

      <Spacer h={space.md} />

      <Row gap={space.sm}>
        <Badge label={SUBJECT_LABEL[current.subject]} />
        <T size="caption" tone="muted">
          {current.capturedAt.slice(5, 10)} 촬영 · 읽기 정확도{' '}
          {current.ocrConfidence === null ? '—' : Math.round(current.ocrConfidence * 100) + '%'}
        </T>
      </Row>

      <Spacer h={space.md} />

      {/* 웹에서는 blob: URL 이 들어온다 */}
      {/^(file|blob|http)/.test(current.localUri) ? (
        <Image
          source={{ uri: current.localUri }}
          style={{ width: '100%', height: 220, borderRadius: 14 }}
          resizeMode="contain"
        />
      ) : (
        <Card>
          <T size="caption" tone="muted">
            원본 이미지가 없는 항목이에요.
          </T>
        </Card>
      )}

      <Spacer h={space.lg} />
      <Divider />
      <Spacer h={space.lg} />

      <T size="body" bold>
        읽은 내용을 고쳐 주세요
      </T>
      <T size="caption" tone="muted" style={{ marginTop: space.xs, marginBottom: space.md }}>
        틀린 글자만 고치면 돼요. 중요한 부분은 ==이렇게== 감싸면 시험 출제 확률을 높게 봐요.
      </T>

      <Field value={text} onChangeText={setText} multiline />

      <Spacer h={space.xl} />
      <Button label="이대로 문제 만들기" onPress={accept} loading={busy} full />
      <Spacer h={space.sm} />
      <Button label="이 장은 건너뛰기" variant="ghost" onPress={discard} disabled={busy} full />

      <Spacer h={space.lg} />
      <View>
        <T size="micro" tone="faint">
          확인할 게 자주 밀리면 설정에서 "읽기 정확도 기준"을 낮춰요. 하루 2~3건이 넘지 않는 게 좋아요.
        </T>
      </View>
    </Screen>
  );
}
