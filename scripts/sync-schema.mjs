/**
 * db/schema.sql → src/db/schema.ts
 *
 * 스키마의 원본은 db/schema.sql 하나다. Expo 번들은 .sql 파일을 못 읽으므로
 * 문자열로 감싼 TS 파일을 만들어 둔다. 스키마를 고치면 이 스크립트를 다시 돌린다.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const sql = readFileSync('db/schema.sql', 'utf8');
const escaped = sql.replace(/`/g, '\`').replace(/\$\{/g, '\${');

const header = [
  '/**',
  ' * db/schema.sql 을 번들에 싣기 위한 자동 생성 파일.',
  ' *',
  ' *   원본은 db/schema.sql 하나뿐이다. 여기를 직접 고치지 말고',
  ' *   db/schema.sql 을 고친 뒤 npm run sync:schema 로 다시 만든다.',
  ' */',
  '',
  'export const SCHEMA_SQL = String.raw`',
].join('\n');

writeFileSync('src/db/schema.ts', header + '\n' + escaped + '`;\n', 'utf8');
console.log('src/db/schema.ts 갱신 완료 (' + sql.split('\n').length + '줄)');
