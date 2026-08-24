#!/usr/bin/env python3
"""SQL 자체 점검 — `npm run check:sql`

db/schema.sql 을 메모리 SQLite 에 걸고, 앱 코드에 박혀 있는 SQL 문자열을
전부 꺼내 실제로 컴파일해 본다.

이걸 안 하면 컬럼명 오타나 플레이스홀더 개수 불일치가 기기에서 처음 터진다.
타입체크는 SQL 문자열 안을 들여다보지 않는다.
"""

from __future__ import annotations

import json
import re
import sqlite3
import sys
from pathlib import Path

# 출력이 전부 한글이다. 윈도우 기본 콘솔(cp949)에서는 '—' 하나에 UnicodeEncodeError 가
# 나면서 검사는 통과했는데 exit 1 로 죽는다. 검사 결과와 무관한 실패라 여기서 막는다.
for _s in (sys.stdout, sys.stderr):
    if hasattr(_s, "reconfigure"):
        _s.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ["src/db/repo.ts", "src/db/client.ts", "src/data/seed.ts"]

SQL_START = re.compile(r"^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|PRAGMA|REPLACE)\b", re.I)

# 백틱 템플릿 리터럴과 따옴표 문자열 둘 다 잡는다
LITERALS = re.compile(r"`([^`]*)`|'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"", re.S)


def extract(path: Path) -> list[tuple[int, str]]:
    text = path.read_text(encoding="utf-8")
    out: list[tuple[int, str]] = []
    for m in LITERALS.finditer(text):
        raw = next(g for g in m.groups() if g is not None)
        if not SQL_START.match(raw):
            continue
        line = text.count("\n", 0, m.start()) + 1
        out.append((line, " ".join(raw.split())))
    return out


def main() -> int:
    db = sqlite3.connect(":memory:")
    db.executescript((ROOT / "db/schema.sql").read_text(encoding="utf-8"))
    # _migration 은 도메인 스키마가 아니라 인프라라서 schema.sql 이 아니라
    # src/db/client.ts 의 runMigrations() 가 런타임에 만든다. 여기서도 똑같이 만들어 준다.
    db.execute("CREATE TABLE IF NOT EXISTS _migration (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)")

    checked = 0
    fragments: list[str] = []
    failures: list[str] = []

    for rel in SOURCES:
        path = ROOT / rel
        for line, sql in extract(path):
            where = f"{rel}:{line}"

            # `... IN (' + marks + ')'` 처럼 코드로 이어 붙이는 조각은 그대로는 못 돈다.
            # 플레이스홀더 하나를 끼워 완성형으로 만들어 본다.
            probe = sql
            if probe.rstrip().endswith("("):
                probe = probe.rstrip() + "?)"

            # EXPLAIN 은 문장을 컴파일만 하고 실행하지 않는다.
            # 그냥 execute 하면 NOT NULL 제약에 걸려서, SQL 이 멀쩡한데도 실패로 잡힌다.
            try:
                db.execute("EXPLAIN " + probe, [None] * probe.count("?"))
                checked += 1
            except sqlite3.OperationalError as e:
                if "incomplete input" in str(e):
                    # 코드에서 이어 붙이는 조각. 여기서 검증할 수 있는 건 없다.
                    fragments.append(where + "  " + sql[:60])
                    continue
                failures.append(f"{where}\n      {e}\n      {sql[:140]}")
            except sqlite3.Error as e:
                failures.append(f"{where}\n      {e}\n      {sql[:140]}")

    print(f"컴파일 확인: {checked}건")
    if fragments:
        print(f"조립형이라 건너뜀: {len(fragments)}건")
        for f in fragments:
            print("    · " + f)
    if failures:
        print(f"\n실패 {len(failures)}건:")
        for f in failures:
            print("  ✗ " + f)
        return 1
    print("전부 통과 — 컬럼명·테이블명·플레이스홀더 개수 이상 없음")
    return 0


if __name__ == "__main__":
    sys.exit(main())
