/**
 * 비밀값 보관. API 키·토큰은 SQLite settings 테이블에 넣지 않는다.
 * 1인 전용 앱이라도 DB 파일은 백업·동기화로 새어 나갈 수 있다.
 *
 * 웹에는 보안 저장소가 없다. localStorage 로 대충 넘기지 않는다 —
 * 웹은 화면을 눈으로 확인하는 용도일 뿐이고, 실제 사용 기기는 iOS/Android 다.
 * 웹에서 키를 못 넣는 대신, 기본 경로인 "직접 입력"은 그대로 다 돌아간다.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY_ANTHROPIC = 'anthropic_api_key';
const KEY_KAKAO_REFRESH = 'kakao_refresh_token';

/** 웹에는 기기 보안 저장소가 없다 */
export const secureStorageAvailable = Platform.OS !== 'web';

export const WEB_NOTICE = '웹에서는 API 키를 저장하지 않아요. 키는 폰의 보안 저장소에만 들어갑니다.';

export const getApiKey = async (): Promise<string | null> =>
  secureStorageAvailable ? SecureStore.getItemAsync(KEY_ANTHROPIC) : null;

export const setApiKey = async (v: string): Promise<void> => {
  if (!secureStorageAvailable) throw new Error(WEB_NOTICE);
  await SecureStore.setItemAsync(KEY_ANTHROPIC, v.trim());
};

export const clearApiKey = async (): Promise<void> => {
  if (!secureStorageAvailable) return;
  await SecureStore.deleteItemAsync(KEY_ANTHROPIC);
};

/** 보호자별 카카오 "나에게 보내기" 토큰 (SPEC 11.1) */
export const getKakaoToken = async (guardianId: string): Promise<string | null> =>
  secureStorageAvailable ? SecureStore.getItemAsync(KEY_KAKAO_REFRESH + '_' + guardianId) : null;

export const setKakaoToken = async (guardianId: string, v: string): Promise<void> => {
  if (!secureStorageAvailable) throw new Error(WEB_NOTICE);
  await SecureStore.setItemAsync(KEY_KAKAO_REFRESH + '_' + guardianId, v);
};

export const clearKakaoToken = async (guardianId: string): Promise<void> => {
  if (!secureStorageAvailable) return;
  await SecureStore.deleteItemAsync(KEY_KAKAO_REFRESH + '_' + guardianId);
};

/** 화면에 보여줄 때는 끝 4자리만 */
export const maskKey = (key: string | null) =>
  !key ? null : key.length <= 8 ? '••••' : '••••••••' + key.slice(-4);
