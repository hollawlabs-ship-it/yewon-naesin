/**
 * 캡처 (SPEC 8)
 *
 * 3분 안에 끝나야 하는 화면이다. 하교 후 지친 상태에서 쓰는 화면이라
 * 선택지를 늘리지 않는다: 찍고 → 과목 확인 → 저장. 끝.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { color, radius, space, SUBJECT_COLOR, SUBJECT_LABEL } from '../../src/theme/tokens';
import { Badge, Button, Card, Chip, Divider, Field, Row, Screen, SectionTitle, Spacer, T } from '../../src/theme/ui';
import { useApp } from '../../src/store/useApp';
import { ingestCapture } from '../../src/ingest/pipeline';
import { ALL_SUBJECTS } from '../../src/engine/sessionBuilder';
import type { Capture, SubjectKey } from '../../src/types';

const SOURCE_LABEL: Record<Capture['sourceType'], string> = {
  handout: '유인물',
  notebook: '필기',
  textbook: '교과서',
  workbook: '문제집',
  past_exam: '기출',
};

/**
 * 직접 입력 칸의 예시. 고른 과목에 맞춰 보여 준다.
 *
 * 과목이 과학 하나였을 때는 화성암 예시 하나로 충분했지만, 국어 유인물을 찍은 아이에게
 * 암석 예시를 보여주면 "여기에 무엇을 적으라는 건지" 한 번 더 생각하게 만든다.
 * 3분 안에 끝나야 하는 화면에서 그 한 번이 캡처를 미루게 한다.
 */
const EXAMPLE_TEXT: Record<SubjectKey, string> = {
  korean: '예)\n말의 뜻을 구별해 주는 소리의 가장 작은 단위를 ==음운==이라고 한다.\n문장에서 동작이나 상태를 나타내는 말을 서술어라고 한다.',
  math: '예)\n두 자연수의 공약수 중에서 가장 큰 수를 ==최대공약수==라고 한다.\n등식의 한 변에 있는 항을 부호를 바꾸어 옮기는 것을 이항이라고 한다.',
  english: '예)\n조동사 뒤에는 언제나 ==동사원형==을 쓴다.\n주어가 3인칭 단수이고 현재시제이면 동사에 -s 를 붙인다.',
  social: '예)\n본초 자오선을 기준으로 동서 위치를 나타낸 좌표를 ==경도==라고 한다.\n지구 내부의 힘이 지표를 높고 험하게 만드는 작용을 융기라고 한다.',
  science: '예)\n마그마가 식어서 굳어진 암석을 ==화성암==이라고 한다.\n퇴적물이 굳어진 암석을 퇴적암이라고 한다.',
};

type Phase = 'shoot' | 'label' | 'saving' | 'saved';

export default function CaptureScreen() {
  const { settings, refresh } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [phase, setPhase] = useState<Phase>('shoot');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [subject, setSubject] = useState<SubjectKey>(settings.activeSubject ?? ALL_SUBJECTS[0]);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [busy, setBusy] = useState(false);
  const [sourceType, setSourceType] = useState<Capture['sourceType']>('handout');
  const [text, setText] = useState('');
  const [result, setResult] = useState<{ cards: number; items: number; note: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const usingVision = settings.ocrProvider === 'claude_vision';

  // 탭 화면은 한 번 뜨면 계속 살아 있다. 그래서 홈에서 과목을 바꿔도 여기 기본값은
  // 처음 뜰 때 과목 그대로 남아, 국어 유인물이 과학으로 저장되는 일이 생긴다.
  // 아직 찍기 전(shoot)일 때만 따라가게 한다 — 라벨 화면에서 손으로 고른 값은 지키다.
  useEffect(() => {
    if (phase !== 'shoot') return;
    if (!settings.activeSubject) return;
    setSubject(settings.activeSubject);
  }, [settings.activeSubject, phase]);

  const shoot = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.8, skipProcessing: false });
      if (!photo?.uri) return;
      setPhotoUri(await persistPhoto(photo.uri));
      setPhase('label');
    } catch (e) {
      setError('사진을 찍지 못했어요: ' + String(e));
    } finally {
      setBusy(false);
    }
  };

  /** 이미 찍어둔 사진이 있을 때. 카메라를 다시 들이대는 것보다 빠르다. */
  const pickFromLibrary = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('사진 접근을 허용해야 앨범에서 고를 수 있어요.');
        return;
      }
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (r.canceled || !r.assets[0]?.uri) return;
      setError(null);
      setPhotoUri(await persistPhoto(r.assets[0].uri));
      setPhase('label');
    } catch (e) {
      setError('사진을 불러오지 못했어요: ' + String(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!photoUri) return;
    if (!usingVision && text.trim().length < 10) {
      setError('읽은 내용을 조금 더 적어 주세요. 문장 한 줄이면 충분해요.');
      return;
    }
    setError(null);
    setPhase('saving');
    try {
      const r = await ingestCapture({
        localUri: photoUri,
        subject,
        sourceType,
        provider: settings.ocrProvider,
        manualText: text,
        generateChoices: settings.generateChoices,
      });
      setResult({
        cards: r.conceptCardCount,
        items: r.itemCount,
        note: r.needsReviewReason ?? r.providerNote,
      });
      setPhase('saved');
      await refresh();
    } catch (e) {
      setError(String(e));
      setPhase('label');
    }
  };

  const again = () => {
    setPhotoUri(null);
    setText('');
    setResult(null);
    setError(null);
    setPhase('shoot');
  };

  /* ── 권한 ── */
  if (!permission) return <Screen><T tone="muted">카메라를 준비하는 중…</T></Screen>;

  if (!permission.granted) {
    // 한 번 거부하면 requestPermission 이 아무 일도 하지 않는다. 그때 버튼만 남겨두면
    // 캡처 탭 전체가 막힌 화면이 된다 — 앨범 경로는 카메라 권한과 무관하니 여기서도 열어 준다.
    const blocked = !permission.canAskAgain;
    return (
      <Screen>
        <Spacer h={space.xl} />
        <Card>
          <T size="title" bold>사진을 찍으려면 카메라가 필요해요</T>
          <T size="caption" tone="muted" style={{ marginTop: space.sm, lineHeight: 20 }}>
            찍은 사진은 이 기기 안에만 저장돼요. 어디로도 보내지 않아요.
          </T>

          {blocked ? (
            <>
              <T size="caption" tone="warn" style={{ marginTop: space.md, lineHeight: 20 }}>
                전에 거부해서 앱에서는 다시 물어볼 수 없어요. 설정에서 카메라를 켜 주세요.
              </T>
              <Button label="설정 열기" onPress={() => void Linking.openSettings()} full style={{ marginTop: space.lg }} />
            </>
          ) : (
            <Button label="카메라 허용하기" onPress={requestPermission} full style={{ marginTop: space.lg }} />
          )}

          <Spacer h={space.sm} />
          <Button label="앨범에서 고르기" variant="secondary" onPress={pickFromLibrary} full />

          {error ? (
            <T size="caption" tone="wrong" style={{ marginTop: space.md }}>
              {error}
            </T>
          ) : null}
        </Card>
      </Screen>
    );
  }

  /* ── 촬영 ── */
  if (phase === 'shoot') {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView ref={cameraRef} style={{ flex: 1 }} facing={facing}>
          {/* 촬영 가이드 오버레이 — 페이지 전체가 프레임 안에, 렌즈는 지면과 수직 */}
          <View style={{ flex: 1, padding: space.lg, justifyContent: 'space-between' }}>
            <Row justify="space-between" style={{ paddingTop: space.xl }}>
              <Badge label={SUBJECT_LABEL[subject]} tint={SUBJECT_COLOR[subject]} />
              <Pressable onPress={() => setFacing(facing === 'back' ? 'front' : 'back')} hitSlop={12}>
                <T size="caption" tone="onAccent">
                  ⟲ 전환
                </T>
              </Pressable>
            </Row>

            <View style={guideFrame} pointerEvents="none" />

            <View style={{ alignItems: 'center', paddingBottom: space.xl }}>
              {error ? (
                <T size="caption" tone="onAccent" center style={{ marginBottom: space.sm }}>
                  {error}
                </T>
              ) : null}
              <T size="caption" tone="onAccent" center style={{ marginBottom: space.md }}>
                페이지 전체가 사각형 안에 들어오게, 위에서 똑바로 내려다보고 찍어요.{'\n'}
                형광펜·별표는 지우지 말고 그대로 두세요.
              </T>
              <Row gap={space.md}>
                <Button label="앨범에서" variant="ghost" onPress={pickFromLibrary} />
                <Button label="찍기" onPress={shoot} loading={busy} />
              </Row>
            </View>
          </View>
        </CameraView>
      </View>
    );
  }

  /* ── 저장 완료 ── */
  if (phase === 'saved' && result) {
    return (
      <Screen>
        <Spacer h={space.xl} />
        <Card tone="correct">
          <T size="title" bold>내일 문제로 나와요</T>
          <T size="caption" tone="muted" style={{ marginTop: space.sm }}>
            개념카드 {result.cards}장 · 문항 {result.items}개를 만들었어요.
          </T>
          {result.note ? (
            <T size="caption" tone="muted" style={{ marginTop: space.sm }}>
              {result.note}
            </T>
          ) : null}
        </Card>
        <Spacer />
        <Button label="한 장 더 찍기" onPress={again} full />
        <Spacer h={space.sm} />
        <Button label="홈으로" variant="secondary" onPress={() => router.push('/')} full />
      </Screen>
    );
  }

  /* ── 라벨링 + 텍스트 ── */
  return (
    <Screen>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={{ width: '100%', height: 200, borderRadius: radius.lg }} resizeMode="cover" />
      ) : null}

      <Spacer />

      {/* 지금 공부하는 과목이 기본값이지만, 다른 과목 유인물도 여기서 바로 넣을 수 있어야 한다 */}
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

      <Spacer />

      <SectionTitle>무슨 자료예요?</SectionTitle>
      <Row wrap gap={space.sm}>
        {(Object.keys(SOURCE_LABEL) as Array<Capture['sourceType']>).map((t) => (
          <Chip key={t} label={SOURCE_LABEL[t]} selected={sourceType === t} onPress={() => setSourceType(t)} />
        ))}
      </Row>

      <Spacer h={space.xl} />
      <Divider />
      <Spacer h={space.lg} />

      {usingVision ? (
        <Card tone="accent">
          <Row gap={space.sm}>
            <Badge label="자동" tint={color.accent} />
            <T size="caption" tone="muted" style={{ flex: 1 }}>
              필기와 형광펜을 읽어서 개념카드를 만들어요. 잠깐 걸릴 수 있어요.
            </T>
          </Row>
        </Card>
      ) : (
        <>
          <SectionTitle hint="중요한 부분은 ==이렇게== 감싸면 시험에 나올 확률을 높게 봐요.">
            읽은 내용을 적어요
          </SectionTitle>
          <Field
            value={text}
            onChangeText={setText}
            multiline
            placeholder={EXAMPLE_TEXT[subject]}
            state={error ? 'wrong' : 'idle'}
          />
          <T size="micro" tone="faint" style={{ marginTop: space.sm }}>
            한 줄에 한 개념씩 적으면 카드가 깔끔하게 나뉘어요.
          </T>
        </>
      )}

      {error ? (
        <T size="caption" tone="wrong" style={{ marginTop: space.md }}>
          {error}
        </T>
      ) : null}

      <Spacer h={space.xl} />
      <Button label="저장하고 문제 만들기" onPress={save} loading={phase === 'saving'} full />
      <Spacer h={space.sm} />
      <Button label="다시 찍기" variant="ghost" onPress={again} full />
    </Screen>
  );
}

/**
 * 찍은 사진을 기기 문서 폴더로 옮긴다. 서버로 올리지 않는다 (CLAUDE.md 규칙 2).
 *
 * 웹에는 documentDirectory 가 없다. 웹은 화면 확인용이라 blob URL 을 그대로 쓰고,
 * 새로고침하면 사라진다는 사실을 감추지 않는다.
 */
async function persistPhoto(uri: string): Promise<string> {
  if (Platform.OS === 'web' || !FileSystem.documentDirectory) return uri;

  const dir = FileSystem.documentDirectory + 'captures/';
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const dest = dir + Date.now() + '.jpg';
  await FileSystem.moveAsync({ from: uri, to: dest });
  return dest;
}

const guideFrame = {
  flex: 1,
  marginTop: space.xl,
  marginBottom: space.lg,
  borderWidth: 2,
  borderColor: 'rgba(255,255,255,0.6)',
  borderRadius: radius.md,
  borderStyle: 'dashed' as const,
};
