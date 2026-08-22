/**
 * SQLite 접근 지점. 기기에서는 expo-sqlite 를 그대로 쓴다.
 *
 * 웹은 `sqlite.web.ts` 가 대신 잡힌다 (Metro 플랫폼 확장자 해석).
 * expo-sqlite 15.x 에는 웹 빌드가 없어서 웹에서는 네이티브 모듈을 못 찾고 앱이 죽는다.
 */
export { openDatabaseAsync, type SQLiteDatabase, type SQLiteBindValue } from 'expo-sqlite';
