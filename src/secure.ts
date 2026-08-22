/**
 * 비밀값 보관. API 키·토큰은 SQLite settings 테이블에 넣지 않는다.
 * 1인 전용 앱이라도 DB 파일은 백업·동기화로 새어 나갈 수 있다.
 */
import * as SecureStore from 'expo-secure-store';

const KEY_ANTHROPIC = 'anthropic_api_key';
const KEY_KAKAO_REFRESH = 'kakao_refresh_token';

export const getApiKey = () => SecureStore.getItemAsync(KEY_ANTHROPIC);
export const setApiKey = (v: string) => SecureStore.setItemAsync(KEY_ANTHROPIC, v.trim());
export const clearApiKey = () => SecureStore.deleteItemAsync(KEY_ANTHROPIC);

/** 보호자별 카카오 "나에게 보내기" 토큰 (SPEC 11.1) */
export const getKakaoToken = (guardianId: string) =>
  SecureStore.getItemAsync(KEY_KAKAO_REFRESH + '_' + guardianId);
export const setKakaoToken = (guardianId: string, v: string) =>
  SecureStore.setItemAsync(KEY_KAKAO_REFRESH + '_' + guardianId, v);
export const clearKakaoToken = (guardianId: string) =>
  SecureStore.deleteItemAsync(KEY_KAKAO_REFRESH + '_' + guardianId);

/** 화면에 보여줄 때는 끝 4자리만 */
export const maskKey = (key: string | null) =>
  !key ? null : key.length <= 8 ? '••••' : '••••••••' + key.slice(-4);
