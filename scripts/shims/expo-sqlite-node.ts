/**
 * 통합 점검 전용 expo-sqlite 대역. Node 내장 `node:sqlite` 로 진짜 SQLite 를 돌린다.
 *
 * 앱 번들에는 절대 들어가지 않는다 — scripts/tsconfig.integration.json 에서만 매핑된다.
 * 목적은 expo-sqlite 어댑터를 흉내내는 게 아니라, 그 위에 있는 우리 코드
 * (client.ts / repo.ts / seed.ts / pipeline.ts)를 실제 SQLite 에 대고 돌려보는 것이다.
 */
import { DatabaseSync } from 'node:sqlite';

export type SQLiteBindValue = string | number | null | Uint8Array | bigint;

export class SQLiteDatabase {
  private db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
  }

  async execAsync(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async runAsync(sql: string, params: SQLiteBindValue[] = []): Promise<{ changes: number; lastInsertRowId: number }> {
    const r = this.db.prepare(sql).run(...normalize(params));
    return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
  }

  async getAllAsync<T>(sql: string, params: SQLiteBindValue[] = []): Promise<T[]> {
    return this.db.prepare(sql).all(...normalize(params)) as T[];
  }

  async getFirstAsync<T>(sql: string, params: SQLiteBindValue[] = []): Promise<T | null> {
    return (this.db.prepare(sql).get(...normalize(params)) as T) ?? null;
  }

  /**
   * expo-sqlite 와 같은 계약: 콜백이 던지면 전부 롤백한다.
   * 이 동작을 대충 흉내내면 트랜잭션 버그가 점검을 통과해버린다.
   */
  async withTransactionAsync(fn: () => Promise<void>): Promise<void> {
    this.db.exec('BEGIN');
    try {
      await fn();
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  async closeAsync(): Promise<void> {
    this.db.close();
  }
}

/** node:sqlite 는 undefined·boolean 을 안 받는다. expo-sqlite 는 받아준다. */
function normalize(params: SQLiteBindValue[]): SQLiteBindValue[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });
}

export async function openDatabaseAsync(name: string): Promise<SQLiteDatabase> {
  // 점검은 항상 빈 메모리 DB 에서 시작한다. 이전 실행이 남긴 상태를 물려받지 않는다.
  return new SQLiteDatabase(process.env.YEWON_TEST_DB ?? ':memory:');
}
