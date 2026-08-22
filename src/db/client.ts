/**
 * 로컬 DB. expo-sqlite 위에 얇은 래퍼만 둔다.
 *
 * 오프라인 우선 (CLAUDE.md 규칙 5). 네트워크는 동기화와 야간 배치에만 쓴다.
 * 업로드 원본(사진·PDF)은 절대 여기 넣지 않는다. 경로만 저장한다 (규칙 2·9).
 */
import * as SQLite from 'expo-sqlite';
import { SCHEMA_SQL } from './schema';

const DB_NAME = 'yewon-naesin.db';

let db: SQLite.SQLiteDatabase | null = null;
let opening: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  if (opening) return opening;

  opening = (async () => {
    const handle = await SQLite.openDatabaseAsync(DB_NAME);
    await handle.execAsync('PRAGMA journal_mode = WAL;');
    await handle.execAsync(SCHEMA_SQL);
    await runMigrations(handle);
    db = handle;
    return handle;
  })();

  return opening;
}

/**
 * schema.sql 은 전부 IF NOT EXISTS 라서 재실행이 안전하다.
 * 컬럼 추가처럼 CREATE 로 안 되는 변경만 여기에 쌓는다.
 */
const MIGRATIONS: Array<{ id: string; sql: string }> = [
  // 예시. 실제 변경이 생기면 여기에 append 한다. 기존 항목은 절대 수정하지 않는다.
  // { id: '0001_add_item_note', sql: 'ALTER TABLE item ADD COLUMN note TEXT' },
];

async function runMigrations(handle: SQLite.SQLiteDatabase) {
  await handle.execAsync(
    'CREATE TABLE IF NOT EXISTS _migration (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)',
  );
  for (const m of MIGRATIONS) {
    const done = await handle.getFirstAsync<{ id: string }>('SELECT id FROM _migration WHERE id = ?', [m.id]);
    if (done) continue;
    await handle.execAsync(m.sql);
    await handle.runAsync('INSERT INTO _migration(id, applied_at) VALUES (?, ?)', [m.id, new Date().toISOString()]);
  }
}

/* ─────────────────── 질의 헬퍼 ─────────────────── */

export async function all<T>(sql: string, params: SQLite.SQLiteBindValue[] = []): Promise<T[]> {
  const handle = await getDb();
  return handle.getAllAsync<T>(sql, params);
}

export async function one<T>(sql: string, params: SQLite.SQLiteBindValue[] = []): Promise<T | null> {
  const handle = await getDb();
  return handle.getFirstAsync<T>(sql, params);
}

export async function run(sql: string, params: SQLite.SQLiteBindValue[] = []): Promise<void> {
  const handle = await getDb();
  await handle.runAsync(sql, params);
}

/** 여러 쓰기를 한 덩어리로. 중간에 실패하면 전부 되돌린다. */
export async function tx(fn: (h: SQLite.SQLiteDatabase) => Promise<void>): Promise<void> {
  const handle = await getDb();
  await handle.withTransactionAsync(async () => {
    await fn(handle);
  });
}

/* ─────────────────── 설정 ─────────────────── */

export async function getSetting(key: string, fallback: string): Promise<string> {
  const row = await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await run('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [
    key,
    value,
  ]);
}

export async function getSettingJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw.value) as T;
  } catch {
    return fallback;
  }
}

export const setSettingJson = (key: string, value: unknown) => setSetting(key, JSON.stringify(value));

/* ─────────────────── 개발용 ─────────────────── */

/** 설정 화면의 "학습 기록 지우기". 되돌릴 수 없으므로 화면에서 한 번 더 묻는다. */
export async function resetLearningData(): Promise<void> {
  await tx(async (h) => {
    for (const t of ['attempt', 'session', 'mastery', 'unit_forecast', 'alert_log', 'delivery_log', 'report']) {
      await h.execAsync('DELETE FROM ' + t);
    }
  });
}

export const json = <T>(raw: string | null, fallback: T): T => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

export const uid = (prefix: string) =>
  prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
