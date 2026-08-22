/**
 * sql.js 의 wasm 을 public/ 으로 복사한다.
 *
 * 웹 타깃은 expo-sqlite 대신 sql.js 를 쓰고(웹 빌드가 없다), 그 wasm 은
 * 정적 파일로 서빙되어야 한다. `npm run web` 이 매번 이걸 먼저 돌린다.
 */
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('public', { recursive: true });
copyFileSync('node_modules/sql.js/dist/sql-wasm.wasm', 'public/sql-wasm.wasm');
console.log('public/sql-wasm.wasm 복사 완료');
