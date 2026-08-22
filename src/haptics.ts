/**
 * 진동 피드백. 없으면 없는 대로 넘어간다.
 *
 * expo-haptics 는 웹에 구현이 없어서 그냥 부르면 던진다. 그리고 이 호출은
 * 화면 렌더 도중(useEffect)에 일어나기 때문에, 던지는 순간 채점 화면이 통째로 죽는다.
 *
 * 진동은 있으면 좋은 것이지 채점 결과를 보여주는 것보다 중요하지 않다.
 * 실패는 삼키되, 삼키는 이유를 여기 한 곳에만 둔다.
 */
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

/** 선택지를 고를 때의 짧은 촉감 */
export function tapFeedback(): void {
  if (!supported) return;
  void Haptics.selectionAsync().catch(() => {});
}

/** 채점 결과. 맞았는지 틀렸는지에 따라 다른 패턴 */
export function gradeFeedback(correct: boolean): void {
  if (!supported) return;
  void Haptics.notificationAsync(
    correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
  ).catch(() => {});
}
