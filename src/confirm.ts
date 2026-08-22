/**
 * 되돌릴 수 없는 동작 앞의 확인 창.
 *
 * react-native-web 의 `Alert.alert` 는 아무것도 하지 않는 빈 껍데기다.
 * 그대로 두면 웹에서 "학습 기록 전부 지우기"를 눌러도 조용히 아무 일이 없어서,
 * 버튼이 고장 난 건지 확인 창이 없는 건지 구분할 수 없다.
 */
import { Alert, Platform } from 'react-native';

export function confirmDestructive(opts: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
}): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(opts.title + '\n\n' + opts.message)) {
      void opts.onConfirm();
    }
    return;
  }

  Alert.alert(opts.title, opts.message, [
    { text: '취소', style: 'cancel' },
    { text: opts.confirmLabel, style: 'destructive', onPress: () => void opts.onConfirm() },
  ]);
}

/** 확인만 받는 단순 알림 */
export function notify(title: string, message: string): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.alert(title + '\n\n' + message);
    return;
  }
  Alert.alert(title, message);
}
