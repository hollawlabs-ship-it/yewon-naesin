/**
 * 공용 컴포넌트. 화면은 여기 있는 것만 조합해서 만든다.
 * 새 시각 요소가 필요하면 화면이 아니라 이 파일에 추가한다.
 */
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type DimensionValue,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { color, font, radius, shadow, space, weight } from './tokens';

/* ─────────────────────────── 텍스트 ─────────────────────────── */

type TextTone = 'default' | 'muted' | 'faint' | 'accent' | 'correct' | 'wrong' | 'warn' | 'onAccent';
type TextSize = keyof typeof font;

const TONE: Record<TextTone, string> = {
  default: color.text,
  muted: color.textMuted,
  faint: color.textFaint,
  accent: color.accent,
  correct: color.correct,
  wrong: color.wrong,
  warn: color.warn,
  onAccent: color.onAccent,
};

export function T({
  children,
  size = 'body',
  tone = 'default',
  bold,
  center,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  size?: TextSize;
  tone?: TextTone;
  bold?: boolean | 'semibold';
  center?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        font[size],
        { color: TONE[tone] },
        bold ? { fontWeight: bold === 'semibold' ? weight.semibold : weight.bold } : null,
        center ? { textAlign: 'center' } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** 섹션 제목 + 부가 설명 */
export function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <View style={{ marginBottom: space.md }}>
      <T size="body" bold>
        {children}
      </T>
      {hint ? (
        <T size="caption" tone="muted" style={{ marginTop: space.xs }}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** 화면 상단 라벨 */
export function Eyebrow({ children, tint = color.accent }: { children: React.ReactNode; tint?: string }) {
  return <Text style={[font.micro, { color: tint, fontWeight: weight.bold }]}>{children}</Text>;
}

/* ─────────────────────────── 레이아웃 ─────────────────────────── */

export function Screen({
  children,
  scroll = true,
  padded = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
}) {
  const inner = padded ? { padding: space.lg, paddingBottom: space.section } : undefined;
  if (!scroll) return <View style={[s.screen, inner]}>{children}</View>;
  return (
    <ScrollView style={s.screen} contentContainerStyle={inner} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({
  children,
  tone = 'surface',
  style,
  onPress,
}: {
  children: React.ReactNode;
  tone?: 'surface' | 'accent' | 'correct' | 'wrong' | 'warn';
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const toneStyle =
    tone === 'accent'
      ? { backgroundColor: color.accentSoft, borderColor: color.accentSoft }
      : tone === 'correct'
        ? { backgroundColor: color.correctSoft, borderColor: color.correctSoft }
        : tone === 'wrong'
          ? { backgroundColor: color.wrongSoft, borderColor: color.wrongSoft }
          : tone === 'warn'
            ? { backgroundColor: color.warnSoft, borderColor: color.warnSoft }
            : null;

  const body = <View style={[s.card, toneStyle, style]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
      {body}
    </Pressable>
  );
}

export function Row({
  children,
  gap = space.sm,
  align = 'center',
  justify = 'flex-start',
  wrap,
  style,
}: {
  children: React.ReactNode;
  gap?: number;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  wrap?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: align, justifyContent: justify, gap },
        wrap ? { flexWrap: 'wrap' } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export const Spacer = ({ h = space.lg }: { h?: number }) => <View style={{ height: h }} />;

export const Divider = ({ inset = 0 }: { inset?: number }) => (
  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: color.line, marginLeft: inset }} />
);

/* ─────────────────────────── 입력 ─────────────────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  full,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || loading;
  const bg =
    variant === 'primary'
      ? color.accent
      : variant === 'danger'
        ? color.wrong
        : variant === 'secondary'
          ? color.surface
          : 'transparent';
  const fg = variant === 'primary' || variant === 'danger' ? color.onAccent : color.text;
  const border = variant === 'secondary' ? color.lineStrong : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: bg, borderColor: border },
        full ? { alignSelf: 'stretch' } : null,
        off ? { opacity: 0.45 } : pressed ? { opacity: 0.8 } : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[font.body, { color: fg, fontWeight: weight.semibold }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({
  value,
  onChangeText,
  placeholder,
  multiline,
  autoFocus,
  keyboardType,
  onSubmitEditing,
  state = 'idle',
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  autoFocus?: boolean;
  keyboardType?: 'default' | 'numeric';
  onSubmitEditing?: () => void;
  state?: 'idle' | 'correct' | 'wrong';
}) {
  const border = state === 'correct' ? color.correct : state === 'wrong' ? color.wrong : color.lineStrong;
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={color.textFaint}
      multiline={multiline}
      autoFocus={autoFocus}
      keyboardType={keyboardType}
      onSubmitEditing={onSubmitEditing}
      returnKeyType="done"
      blurOnSubmit={!multiline}
      style={[
        s.field,
        font.body,
        { borderColor: border, color: color.text },
        multiline ? { minHeight: 120, textAlignVertical: 'top' } : null,
      ]}
    />
  );
}

/** 선택지·필터에 쓰는 토글 칩 */
export function Chip({
  label,
  selected,
  onPress,
  tint = color.accent,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tint?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        s.chip,
        selected ? { backgroundColor: tint, borderColor: tint } : { borderColor: color.lineStrong },
        pressed && onPress ? { opacity: 0.75 } : null,
      ]}
    >
      <Text
        style={[font.caption, { color: selected ? color.onAccent : color.textMuted, fontWeight: weight.semibold }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * 작은 상태 배지. 누를 수 없다.
 *
 * ⚠ 세로로 쌓이는 자리(Row 밖)에 그냥 두면 기본 stretch 로 폭 전체를 채워 띠처럼 보인다.
 *   그런 자리에서는 `<Row>` 로 감싸서 쓴다. 여기서 alignSelf 를 박아 두면 반대로
 *   Row 안에 있는 대부분의 배지가 가운데 정렬을 잃는다.
 */
export function Badge({ label, tint = color.textMuted }: { label: string; tint?: string }) {
  return (
    <View style={[s.badge, { backgroundColor: tint + '1A' }]}>
      <Text style={[font.micro, { color: tint, fontWeight: weight.bold }]}>{label}</Text>
    </View>
  );
}

/* ─────────────────────────── 진행 표시 ─────────────────────────── */

export function ProgressBar({ value, tint = color.accent }: { value: number; tint?: string }) {
  const pct = Math.max(0, Math.min(1, value));
  const width: DimensionValue = `${Math.round(pct * 1000) / 10}%`;
  return (
    <View style={s.track}>
      <View style={[s.fill, { width, backgroundColor: tint }]} />
    </View>
  );
}

/** 세션 진행. 무한 목록이 아니라 "끝이 보이는" 표시 (CLAUDE.md 규칙 6) */
export function StepDots({ total, current }: { total: number; current: number }) {
  return (
    <Row gap={space.xs}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            s.dot,
            i < current
              ? { backgroundColor: color.accent }
              : i === current
                ? { backgroundColor: color.accent, width: space.lg }
                : { backgroundColor: color.lineStrong },
          ]}
        />
      ))}
    </Row>
  );
}

/* ─────────────────────────── 빈 화면 ─────────────────────────── */

/** "데이터 없음" 금지. 빈 화면은 초대장이다 (SPEC 9). */
export function Empty({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
      <T size="body" bold center>
        {title}
      </T>
      {body ? (
        <T size="caption" tone="muted" center style={{ marginTop: space.sm, maxWidth: 280 }}>
          {body}
        </T>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: space.lg }} /> : null}
    </Card>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    padding: space.lg,
    ...shadow.card,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    backgroundColor: color.surface,
  },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badge: {
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: color.surfaceAlt, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  dot: { width: 6, height: 6, borderRadius: radius.pill },
});
