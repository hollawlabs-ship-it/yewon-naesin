/**
 * 데이터 경로 통합 점검 — `npm run check:db`
 *
 * expo-sqlite 를 Node 내장 SQLite 로 바꿔 끼우고, 하루 흐름을 통째로 돌린다.
 *
 *   스키마 적용 → 시드 → 캡처 적재 → 개념카드·문항 생성
 *   → 세션 조립 → 풀이 기록 → 간격반복 → 숙달도 → 검수 큐 → 데이터 삭제
 *
 * 순수 함수 테스트(check:engine)가 못 잡는 것을 여기서 잡는다:
 * 트랜잭션, JSON 직렬화 왕복, 컬럼 매핑, 그리고 진짜 SQL 위에서의 순서 보장.
 */
import assert from 'node:assert/strict';

import { getDb, getSetting, resetLearningData, setSetting } from '../src/db/client';
import {
  attemptsBetween,
  captureCountOn,
  capturedSubjectsOn,
  completeSession,
  conceptCardPool,
  countItems,
  createSession,
  findSession,
  getItems,
  itemPool,
  listReviewQueue,
  listUnits,
  masteryMap,
  nextExam,
  recordAttempt,
  upsertExam,
  upsertMastery,
} from '../src/db/repo';
import { clearSeed, seedIfEmpty } from '../src/data/seed';
import { ingestCapture, reingestCorrected } from '../src/ingest/pipeline';
import { buildSession } from '../src/engine/sessionBuilder';
import { ymd } from '../src/engine/spacedRepetition';
import '../src/ocr/manual';

let passed = 0;
const failures: string[] = [];

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed += 1;
    console.log('  ✓ ' + name);
  } catch (e) {
    const msg = String(e instanceof Error ? e.stack?.split('\n').slice(0, 3).join('\n      ') : e);
    failures.push(name + '\n      ' + msg);
    console.log('  ✗ ' + name + '\n      ' + msg);
  }
}

function section(t: string) {
  console.log('\n' + t);
}

async function main() {
  const today = ymd(new Date());

  /* ═════════ 스키마 · 시드 ═════════ */

  section('DB 초기화');

  await test('schema.sql 이 expo-sqlite 계약대로 걸린다', async () => {
    const db = await getDb();
    const rows = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
    );
    assert.ok(rows.length >= 20, '테이블 ' + rows.length + '개');
    assert.ok(rows.some((r) => r.name === 'item'));
    assert.ok(rows.some((r) => r.name === '_migration'), '마이그레이션 테이블이 없다');
  });

  await test('설정 기본값이 들어가 있다', async () => {
    assert.equal(await getSetting('ocr_review_threshold', 'MISSING'), '0.85');
    assert.equal(await getSetting('speed_factor', 'MISSING'), '1.0');
  });

  await test('설정 쓰기/읽기 왕복', async () => {
    await setSetting('speed_factor', '1.25');
    assert.equal(await getSetting('speed_factor', 'x'), '1.25');
    await setSetting('speed_factor', '1.0');
  });

  await test('시드가 들어가고 두 번 넣지 않는다', async () => {
    assert.equal(await seedIfEmpty(), true, '첫 시드가 안 들어갔다');
    const units = await listUnits('science');
    assert.equal(units.length, 7);
    assert.equal(await seedIfEmpty(), false, '시드가 두 번 들어갔다');
    assert.equal((await listUnits('science')).length, 7);
  });

  await test('시드에서 문항이 실제로 만들어졌다', async () => {
    const { total, byFormat } = await countItems('science');
    assert.ok(total >= 20, '문항 ' + total + '개');
    assert.ok(byFormat.blank > 0, '괄호넣기가 없다');
  });

  await test('unit path 가 JSON 왕복을 견딘다', async () => {
    const units = await listUnits('science');
    const path = JSON.parse(units[0].path) as string[];
    assert.ok(Array.isArray(path) && path.length === 2, JSON.stringify(path));
    assert.ok(path[0].includes('지권'));
  });

  await test('개념카드 blank_candidates 가 JSON 왕복을 견딘다', async () => {
    const db = await getDb();
    const row = await db.getFirstAsync<{ text: string; blank_candidates: string }>(
      'SELECT text, blank_candidates FROM concept_card LIMIT 1',
    );
    assert.ok(row);
    const blanks = JSON.parse(row.blank_candidates) as Array<{ start: number; end: number; kind: string }>;
    assert.ok(blanks.length > 0, '빈칸 후보가 비어 있다');
    for (const b of blanks) {
      assert.ok(b.end > b.start && b.end <= row.text.length, JSON.stringify(b));
    }
  });

  /* ═════════ 캡처 → 문항 ═════════ */

  section('캡처 파이프라인');

  let capturedItemsBefore = 0;

  await test('직접 입력 캡처가 개념카드와 문항으로 이어진다', async () => {
    capturedItemsBefore = (await countItems('science')).total;
    const r = await ingestCapture({
      localUri: 'file:///fake/handout1.jpg',
      subject: 'science',
      sourceType: 'handout',
      provider: 'manual',
      manualText:
        '두 물체가 닿은 면에서 운동을 방해하는 힘을 ==마찰력==이라고 한다.\n' +
        '마찰력의 크기는 접촉면이 거칠수록 커진다.\n' +
        '액체가 물체를 밀어 올리는 힘을 부력이라고 한다.',
    });
    assert.equal(r.status, 'ingested');
    assert.equal(r.needsReviewReason, null);
    assert.equal(r.conceptCardCount, 3, '개념카드 ' + r.conceptCardCount + '장');
    assert.ok(r.itemCount > 0, '문항이 안 만들어졌다');
    assert.equal((await countItems('science')).total, capturedItemsBefore + r.itemCount);
  });

  await test('== == 강조가 emphasis_score 로 실제 저장된다', async () => {
    const db = await getDb();
    const row = await db.getFirstAsync<{ emphasis_score: number; text: string }>(
      "SELECT emphasis_score, text FROM concept_card WHERE text LIKE '%마찰력%' ORDER BY rowid DESC LIMIT 1",
    );
    assert.ok(row, '마찰력 카드가 없다');
    assert.ok(row.emphasis_score > 0, '강조 점수가 0이다: ' + row.emphasis_score);
  });

  await test('원본 경로만 저장하고 이미지는 DB에 안 들어간다 (규칙 2)', async () => {
    const db = await getDb();
    const row = await db.getFirstAsync<{ local_uri: string }>(
      "SELECT local_uri FROM capture WHERE local_uri LIKE 'file:%' LIMIT 1",
    );
    assert.equal(row?.local_uri, 'file:///fake/handout1.jpg');
    const cols = await db.getAllAsync<{ name: string }>("SELECT name FROM pragma_table_info('capture')");
    assert.ok(!cols.some((c) => /blob|image|data/i.test(c.name)), '이미지 컬럼이 있다');
  });

  await test('오늘 캡처한 과목·건수를 홈이 읽을 수 있다', async () => {
    assert.ok((await capturedSubjectsOn(today)).includes('science'));
    assert.ok((await captureCountOn(today)) >= 1);
  });

  await test('내용이 부실하면 문항을 억지로 만들지 않는다', async () => {
    const r = await ingestCapture({
      localUri: 'file:///fake/blank.jpg',
      subject: 'science',
      sourceType: 'notebook',
      provider: 'manual',
      manualText: '오늘 끝.',
    });
    assert.equal(r.conceptCardCount, 0);
    assert.equal(r.itemCount, 0);
  });

  /* ═════════ 검수 큐 ═════════ */

  section('검수 큐');

  await test('신뢰도가 낮으면 문항을 만들지 않고 검수로 보낸다', async () => {
    await setSetting('ocr_review_threshold', '1.1'); // 무조건 검수로 가게
    const before = (await countItems('science')).total;
    const r = await ingestCapture({
      localUri: 'file:///fake/blurry.jpg',
      subject: 'science',
      sourceType: 'handout',
      provider: 'manual',
      manualText: '기체 입자는 스스로 끊임없이 움직이며 이를 확산이라고 한다.',
    });
    assert.equal(r.status, 'needs_review');
    assert.equal(r.itemCount, 0, '검수 대상인데 문항이 만들어졌다');
    assert.equal((await countItems('science')).total, before, '문제은행이 늘었다');
    assert.ok(r.needsReviewReason);
    await setSetting('ocr_review_threshold', '0.85');
  });

  await test('검수 큐에 그 항목이 잡힌다', async () => {
    const q = await listReviewQueue();
    assert.equal(q.length, 1, '큐 ' + q.length + '건');
    assert.equal(q[0].localUri, 'file:///fake/blurry.jpg');
  });

  await test('사람이 고쳐 넣으면 문항이 만들어지고 큐에서 빠진다', async () => {
    const q = await listReviewQueue();
    const before = (await countItems('science')).total;
    const r = await reingestCorrected(q[0].id, {
      subject: 'science',
      sourceType: 'handout',
      text: '기체 입자가 스스로 퍼져 나가는 현상을 ==확산==이라고 한다.',
    });
    assert.ok(r.conceptCardCount > 0);
    assert.ok(r.itemCount > 0);
    assert.ok((await countItems('science')).total > before);
    assert.equal((await listReviewQueue()).length, 0, '큐에서 안 빠졌다');
  });

  /* ═════════ 세션 · 풀이 ═════════ */

  section('세션과 풀이');

  let sessionId = '';
  let firstItemId = '';

  await test('실제 문제은행으로 세션이 조립된다', async () => {
    const items = await itemPool('science');
    const cards = await conceptCardPool('science');
    assert.ok(items.length > 0 && cards.length > 0);

    const built = buildSession({
      date: new Date(),
      subject: 'science',
      items,
      conceptCards: cards,
      masteryByStandard: await masteryMap(),
    });
    const basic = built.stages.find((s) => s.stage === 'basic');
    assert.ok(basic && basic.itemIds.length > 0, '기초 단계가 비었다');
    assert.ok(basic.estimatedSec <= basic.budgetSec);
    firstItemId = basic.itemIds[0];

    sessionId = await createSession({
      date: ymd(new Date()),
      subject: 'science',
      budgetSec: built.plan.budgetSec,
      plan: built.plan,
      examMode: false,
    });
    assert.ok(sessionId);
  });

  await test('세션 계획이 JSON 왕복을 견딘다', async () => {
    const row = await findSession(ymd(new Date()), 'science');
    assert.ok(row);
    const plan = JSON.parse(row.plan) as { stages: Array<{ stage: string; itemIds: string[] }> };
    assert.ok(plan.stages.some((s) => s.stage === 'basic'));
  });

  await test('getItems 가 계획 순서를 그대로 지킨다', async () => {
    const items = await itemPool('science');
    const ids = items.slice(0, 5).map((i) => i.id).reverse();
    const fetched = await getItems(ids);
    assert.deepEqual(fetched.map((i) => i.id), ids);
  });

  await test('선택지가 있는 문항은 Choice[] 로 복원된다', async () => {
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO item(id, subject, curriculum_ver, skill_tags, difficulty, irt_b, target_time_sec, format,
                        stem, choices, answer, solution_steps, source_type, emphasis_score, verified,
                        exposure_count, review_stage, created_at)
       VALUES ('mc_probe','science','2022개정','[]','applied',0,60,'mc_incorrect','다음 중 옳지 않은 것은?',
               ?, 'c0', '[]', 'handout', 0, 1, 0, 0, ?)`,
      [
        JSON.stringify([
          { id: 'c0', text: '틀린 진술', distractorRule: 'scope_error' },
          { id: 'c1', text: '참 진술', sourceSpan: { captureId: 'x', start: 0, end: 3 } },
        ]),
        new Date().toISOString(),
      ],
    );
    const [item] = await getItems(['mc_probe']);
    assert.ok(Array.isArray(item.choices));
    assert.equal(item.choices?.[0].distractorRule, 'scope_error');
    assert.ok(item.choices?.[1].sourceSpan, 'sourceSpan 이 사라졌다');
    await db.runAsync("DELETE FROM item WHERE id = 'mc_probe'");
  });

  await test('오답 기록이 간격반복을 1일로 잡는다', async () => {
    await recordAttempt({
      sessionId,
      itemId: firstItemId,
      correct: false,
      chosenChoiceId: null,
      elapsedSec: 40,
      cause: 'concept_gap',
    });
    const db = await getDb();
    const row = await db.getFirstAsync<{ review_stage: number; next_due: string; exposure_count: number; last_seen: string }>(
      'SELECT review_stage, next_due, exposure_count, last_seen FROM item WHERE id = ?',
      [firstItemId],
    );
    assert.equal(row?.review_stage, 0);
    assert.equal(row?.exposure_count, 1);
    assert.equal(row?.last_seen, today);
    const tomorrow = ymd(new Date(Date.now() + 86400000));
    assert.equal(row?.next_due, tomorrow);
  });

  await test('정답 기록이 다음 단계(3일)로 올린다', async () => {
    await recordAttempt({
      sessionId,
      itemId: firstItemId,
      correct: true,
      chosenChoiceId: null,
      elapsedSec: 20,
      cause: null,
    });
    const db = await getDb();
    const row = await db.getFirstAsync<{ review_stage: number; next_due: string; exposure_count: number }>(
      'SELECT review_stage, next_due, exposure_count FROM item WHERE id = ?',
      [firstItemId],
    );
    assert.equal(row?.review_stage, 1);
    assert.equal(row?.exposure_count, 2);
    assert.equal(row?.next_due, ymd(new Date(Date.now() + 3 * 86400000)));
  });

  await test('응답이 기간 조회로 잡힌다', async () => {
    const from = ymd(new Date(Date.now() - 86400000)) + 'T00:00:00';
    const to = today + 'T23:59:59.999Z';
    const rows = await attemptsBetween(from, to);
    assert.equal(rows.length, 2, '응답 ' + rows.length + '건');
    assert.equal(rows[0].correct, false);
    assert.equal(rows[0].cause, 'concept_gap');
    assert.equal(rows[1].correct, true);
  });

  await test('숙달도 upsert 가 두 번 넣지 않고 갱신한다', async () => {
    await upsertMastery([{ standardCode: '9과-지권-01', subject: 'science', score: 40, attempts: 3 }]);
    await upsertMastery([{ standardCode: '9과-지권-01', subject: 'science', score: 65, attempts: 5 }]);
    const map = await masteryMap();
    assert.equal(map['9과-지권-01'], 65);
    const db = await getDb();
    const row = await db.getFirstAsync<{ n: number }>(
      "SELECT COUNT(*) AS n FROM mastery WHERE standard_code = '9과-지권-01'",
    );
    assert.equal(row?.n, 1, '행이 중복 생성됐다');
  });

  await test('세션 완료가 기록된다', async () => {
    await completeSession(sessionId);
    const row = await findSession(ymd(new Date()), 'science');
    assert.ok(row?.completed_at, '완료 시각이 안 찍혔다');
  });

  /* ═════════ 시험 일정 ═════════ */

  section('시험 일정');

  await test('시험을 넣고 다음 시험으로 읽는다', async () => {
    const future = ymd(new Date(Date.now() + 30 * 86400000));
    await upsertExam({ id: 'exam_1', kind: 'final', term: '2026-1', date: future });
    const e = await nextExam(today);
    assert.equal(e?.id, 'exam_1');
    assert.equal(e?.date, future);
  });

  await test('지난 시험은 다음 시험으로 안 잡힌다', async () => {
    const db = await getDb();
    await db.runAsync("UPDATE exam SET date = '2020-01-01' WHERE id = 'exam_1'");
    assert.equal(await nextExam(today), null);
  });

  /* ═════════ 트랜잭션 · 삭제 ═════════ */

  section('트랜잭션과 삭제');

  await test('트랜잭션이 실패하면 전부 되돌아간다', async () => {
    const db = await getDb();
    const before = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM item'))!.n;
    await assert.rejects(
      db.withTransactionAsync(async () => {
        await db.runAsync(
          `INSERT INTO item(id, subject, curriculum_ver, skill_tags, difficulty, irt_b, target_time_sec,
                            format, stem, answer, solution_steps, source_type, emphasis_score, verified,
                            exposure_count, review_stage, created_at)
           VALUES ('tx_probe','science','2022개정','[]','basic',0,30,'blank','s','a','[]','handout',0,1,0,0,?)`,
          [new Date().toISOString()],
        );
        throw new Error('의도적 실패');
      }),
    );
    const after = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM item'))!.n;
    assert.equal(after, before, '롤백이 안 됐다');
  });

  await test('학습 기록 삭제는 문제은행을 건드리지 않는다', async () => {
    const itemsBefore = (await countItems('science')).total;
    const cardsBefore = (await conceptCardPool('science')).length;
    await resetLearningData();
    assert.equal((await attemptsBetween('2000-01-01', '2999-01-01')).length, 0);
    assert.equal(Object.keys(await masteryMap()).length, 0);
    assert.equal((await countItems('science')).total, itemsBefore, '문항이 지워졌다');
    assert.equal((await conceptCardPool('science')).length, cardsBefore, '개념카드가 지워졌다');
  });

  await test('예시 데이터만 골라 지우고 직접 찍은 건 남긴다', async () => {
    const before = (await countItems('science')).total;
    await clearSeed();
    const after = (await countItems('science')).total;
    assert.ok(after > 0, '직접 찍은 문항까지 지워졌다');
    assert.ok(after < before, '시드가 안 지워졌다');
    const db = await getDb();
    const seedLeft = await db.getFirstAsync<{ n: number }>(
      "SELECT COUNT(*) AS n FROM concept_card WHERE capture_id = 'cap_seed_science'",
    );
    assert.equal(seedLeft?.n, 0);
  });

  /* ═════════ 결과 ═════════ */

  console.log('\n' + '─'.repeat(56));
  if (failures.length) {
    console.log(`실패 ${failures.length}건 / 통과 ${passed}건\n`);
    for (const f of failures) console.log('  ✗ ' + f + '\n');
    process.exit(1);
  }
  console.log(`전부 통과 — ${passed}건`);
}

void main();
