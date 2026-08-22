/**
 * 웹 전용 SQLite 어댑터 (sql.js / WebAssembly).
 *
 * expo-sqlite 15.x 에는 웹 빌드가 없다. 웹에서 `expo-sqlite` 를 부르면
 * "Cannot find native module 'ExpoSQLite'" 로 앱이 통째로 죽는다.
 *
 * ⚠ 웹은 **화면 확인용**이다. 실제 사용 기기는 iOS/Android 이고, 거기서는
 *   `sqlite.ts` 를 통해 expo-sqlite 가 그대로 쓰인다. 이 파일은 앱 번들의
 *   네이티브 경로에 절대 들어가지 않는다.
 *
 * 저장은 localStorage 에 한다. 진짜 SQLite 엔진(wasm)이 돌지만
 * 브라우저 저장소를 지우면 같이 사라진다 — 그 사실을 감추지 않는다.
 */
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';

export type SQLiteBindValue = string | number | null | Uint8Array | bigint | boolean | undefined;

const STORAGE_KEY = 'yewon-naesin.sqlite';

let sqlJs: SqlJsStatic | null = null;

async function getSqlJs(): Promise<SqlJsStatic> {
  if (sqlJs) return sqlJs;
  // wasm 은 public/ 에서 그대로 서빙된다 (npm 스크립트가 복사해 둔다).
  //
  // 경로가 두 가지다:
  //   - 배포(GitHub Pages): /<repo>/ 하위라서 루트 절대경로로 찾으면 404 가 난다.
  //   - dev 서버: baseUrl 을 무시하고 항상 루트('/')에서 public/ 을 서빙한다.
  // EXPO_BASE_URL 은 dev 에서도 값이 들어 있어서 그대로 쓰면 dev 가 깨진다.
  // 404 는 HTML 을 돌려주고, WebAssembly.instantiate 가 "expected magic word" 로 죽는다.
  const base = __DEV__ ? '' : (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');
  sqlJs = await initSqlJs({ locateFile: (f: string) => base + '/' + f });
  return sqlJs;
}

export class SQLiteDatabase {
  private db: Database;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(db: Database) {
    this.db = db;
  }

  async execAsync(sql: string): Promise<void> {
    this.db.exec(sql);
    this.scheduleSave();
  }

  async runAsync(sql: string, params: SQLiteBindValue[] = []): Promise<{ changes: number; lastInsertRowId: number }> {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(normalize(params));
      stmt.step();
    } finally {
      stmt.free();
    }
    this.scheduleSave();
    return {
      changes: this.db.getRowsModified(),
      lastInsertRowId: Number(this.scalar('SELECT last_insert_rowid()') ?? 0),
    };
  }

  async getAllAsync<T>(sql: string, params: SQLiteBindValue[] = []): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    const out: T[] = [];
    try {
      stmt.bind(normalize(params));
      while (stmt.step()) out.push(stmt.getAsObject() as T);
    } finally {
      stmt.free();
    }
    return out;
  }

  async getFirstAsync<T>(sql: string, params: SQLiteBindValue[] = []): Promise<T | null> {
    const rows = await this.getAllAsync<T>(sql, params);
    return rows[0] ?? null;
  }

  /** expo-sqlite 와 같은 계약: 콜백이 던지면 전부 롤백한다. */
  async withTransactionAsync(fn: () => Promise<void>): Promise<void> {
    this.db.exec('BEGIN');
    try {
      await fn();
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    this.scheduleSave();
  }

  async closeAsync(): Promise<void> {
    this.save();
    this.db.close();
  }

  private scalar(sql: string): unknown {
    const stmt = this.db.prepare(sql);
    try {
      return stmt.step() ? stmt.get()[0] : null;
    } finally {
      stmt.free();
    }
  }

  /** 쓰기마다 통째로 직렬화하면 느리다. 잠깐 모았다 한 번에 저장한다. */
  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 250);
  }

  private save() {
    try {
      const bytes = this.db.export();
      let binary = '';
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
      localStorage.setItem(STORAGE_KEY, btoa(binary));
    } catch (e) {
      // 저장에 실패해도 화면은 계속 돌아야 한다. 다만 조용히 넘기지는 않는다.
      console.warn('[web] SQLite 저장 실패 — 새로고침하면 데이터가 사라집니다:', e);
    }
  }
}

/** sql.js 는 boolean·undefined 를 못 받는다. expo-sqlite 는 받아준다. */
function normalize(params: SQLiteBindValue[]): Array<string | number | null | Uint8Array> {
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (typeof p === 'bigint') return Number(p);
    return p;
  });
}

export async function openDatabaseAsync(_name: string): Promise<SQLiteDatabase> {
  const SQL = await getSqlJs();

  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  if (saved) {
    try {
      const binary = atob(saved);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      return new SQLiteDatabase(new SQL.Database(bytes));
    } catch {
      console.warn('[web] 저장된 DB를 못 읽어 새로 시작합니다.');
    }
  }
  return new SQLiteDatabase(new SQL.Database());
}
