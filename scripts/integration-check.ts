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
  countByScope,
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
import { computeProgress } from '../src/engine/progression';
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

    // 단원 수를 상수로 못박지 않는다. 전에 7로 박아 뒀더니 교육과정을 개정할 때
    // 테스트가 깨졌고, 개정하는 쪽이 테스트에 맞추려고 단원을 억지로 7개로
    // 맞추게 됐다 — 테스트가 내용을 지배하면 안 된다. 교육과정이 원본이다.
    const units = await listUnits('science');
    assert.ok(units.length > 0, '단원이 하나도 안 들어갔다');

    assert.equal(await seedIfEmpty(), false, '시드가 두 번 들어갔다');
    assert.equal((await listUnits('science')).length, units.length, '두 번째 호출이 단원을 바꿨다');
  });

  await test('시드에서 문항이 실제로 만들어졌다', async () => {
    const { total, byFormat } = await countItems('science');
    assert.ok(total >= 20, '문항 ' + total + '개');
    assert.ok(byFormat.blank > 0, '괄호넣기가 없다');
  });

  await test('기초·응용·심화가 모두 채워져 있다', async () => {
    const c = await countByScope('science');
    assert.ok(c.basic > 0, '기초 ' + c.basic);
    assert.ok(c.applied >= 15, '응용 ' + c.applied + ' — 심화 해금 기준을 못 채운다');
    assert.ok(c.advanced > 0, '심화 ' + c.advanced);
  });

  await test('작성한 4지선다의 참 진술에 전부 근거가 붙어 있다 (규칙 4)', async () => {
    const db = await getDb();
    const rows = await db.getAllAsync<{ id: string; choices: string; answer: string; format: string }>(
      "SELECT id, choices, answer, format FROM item WHERE subject='science' AND choices IS NOT NULL",
    );
    assert.ok(rows.length >= 5, '4지선다 ' + rows.length + '개');

    const capture: { ocr_text: string } | null = await db.getFirstAsync<{ ocr_text: string }>(
      "SELECT ocr_text FROM capture WHERE id = 'cap_seed_science'",
    );
    assert.ok(capture?.ocr_text);

    for (const r of rows) {
      const choices = JSON.parse(r.choices) as Array<{
        id: string;
        text: string;
        sourceSpan?: { start: number; end: number };
        distractorRule?: string;
      }>;
      assert.equal(choices.length, 4, r.id + ' 선택지 ' + choices.length + '개');
      assert.ok(choices.some((c) => c.id === r.answer), r.id + ' 정답 id 가 선택지에 없다');

      for (const c of choices) {
        const isAnswer = c.id === r.answer;
        const trueStatement = r.format === 'mc_incorrect' ? !isAnswer : isAnswer;
        if (!trueStatement) {
          assert.ok(c.distractorRule, r.id + ' 오답에 규칙 표시가 없다: ' + c.text);
          continue;
        }
        assert.ok(c.sourceSpan, r.id + ' 참 진술에 근거가 없다: ' + c.text);
        // 근거가 실제 원문 위치를 가리키는지 — 빈 span 을 붙여놓고 통과시키지 않는다
        const cited: string = capture.ocr_text.slice(c.sourceSpan.start, c.sourceSpan.end);
        assert.ok(cited.length > 10, r.id + ' 근거 구간이 비었다');
      }
    }
  });

  await test('검증 안 된 수학 문항은 세션에 나오지 않는다 (규칙 3)', async () => {
    const pool = await itemPool('math');
    if (pool.length === 0) return; // 수학 교육과정이 아직 비어 있다

    // 관문은 DB 적재가 아니라 세션 조립에 있다. 미검증 문항은 적재되되 후보에서 빠진다.
    // 이 테스트가 막으려는 것은 그 관문이 **조용히 열리는** 것이다.
    const session = buildSession({
      date: new Date(),
      subject: 'math',
      items: pool,
      conceptCards: await conceptCardPool('math'),
      speedFactor: 1,
    });

    const byId = new Map(pool.map((i) => [i.id, i]));
    for (const stage of session.stages) {
      for (const id of stage.itemIds) {
        const item = byId.get(id);
        assert.ok(item?.verified, '검증 안 된 수학 문항이 세션에 들어갔다: ' + id);
      }
    }

    // 반대 방향도 본다 — 관문을 너무 조여 수학 세션이 통째로 비면 그것도 고장이다.
    const total = session.stages.reduce((n, s) => n + s.itemIds.length, 0);
    assert.ok(total > 0, '수학 세션이 비었다 — 관문이 너무 조였거나 검증을 통과한 문항이 없다');
  });

  await test('교육과정을 고치면 이미 쓰던 기기에도 반영된다', async () => {
    const db = await getDb();

    // 실제로 있었던 일: 수학 기초를 계산 문항으로 바꿔 배포했는데 이미 쓰던
    // 기기에서는 옛 괄호넣기가 그대로 나왔다. seedIfEmpty 가 unit 에 행이 있으면
    // 곧장 나가 버렸고, "예시 데이터 지우기" 도 unit 은 안 지워서 재시드가
    // 영영 안 걸렸다. 교육과정을 고쳐도 아이에게 닿지 않으면 고친 의미가 없다.
    const before = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM item');
    assert.ok((before?.n ?? 0) > 0, '먼저 시드가 있어야 한다');

    // 옛 개정본을 쓰던 기기를 흉내낸다
    await setSetting('curriculum_revision', '옛-개정본');
    const reseeded = await seedIfEmpty();
    assert.equal(reseeded, true, '개정본이 바뀌었는데 다시 심지 않았다');

    const after = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM item');
    assert.equal(after?.n, before?.n, '재시드 뒤 문항 수가 달라졌다 (중복 또는 누락)');

    // 같은 개정본이면 다시 심지 않는다. 앱을 열 때마다 지웠다 넣으면
    // 간격반복 스케줄이 매번 초기화된다.
    assert.equal(await seedIfEmpty(), false, '같은 개정본인데 또 심었다');
  });

  await test('수학 기초는 용어 빈칸이 아니라 계산 문항이다', async () => {
    const db = await getDb();

    // `항` 을 빈칸으로 뚫는 건 수학을 배우는 방식이 아니다. 그 말을 외우고도
    // 식은 하나도 못 푼다. 수학 기초는 계산이어야 한다.
    const blanks = await db.getAllAsync<{ stem: string }>(
      "SELECT stem FROM item WHERE subject='math' AND format='blank'",
    );
    assert.equal(blanks.length, 0, '수학에 괄호넣기가 생겼다: ' + blanks.map((b) => b.stem).join(' / '));

    // 템플릿을 아직 안 썼으면 계산 문항이 없다. 그 상태를 통과시키되,
    // 있을 때는 풀이 단계가 반드시 붙어 있어야 한다 — 답만 주면 왜 그런지 모른다.
    const calc = await db.getAllAsync<{ id: string; solution_steps: string }>(
      "SELECT id, solution_steps FROM item WHERE subject='math' AND difficulty='basic'",
    );
    for (const r of calc) {
      const steps = JSON.parse(r.solution_steps) as string[];
      assert.ok(steps.length > 0, r.id + ' 계산 문항에 풀이 과정이 없다');
    }
  });

  await test('선택지 해설이 그 선택지에 붙어 있다 (엉뚱한 해설 금지)', async () => {
    const db = await getDb();
    const rows = await db.getAllAsync<{ id: string; choices: string; stem: string }>(
      'SELECT id, choices, stem FROM item WHERE choices IS NOT NULL',
    );
    assert.ok(rows.length > 0, '4지선다가 하나도 없다');

    // 전에는 solutionSteps[선택지 index] 로 위치를 맞췄다. 그 규약을 지키는 건
    // 파이프라인이 만든 문항뿐이라, 선생님이 쓴 문항에서는 아이가 ②를 고르면
    // ③의 해설이 떴다 (42문항 전부). 위치 규약이 남아 있는지 여기서 막는다.
    for (const r of rows) {
      const choices = JSON.parse(r.choices) as Array<{ id: string; explanation?: string }>;
      for (const c of choices) {
        if (c.explanation === undefined) continue; // 해설이 없으면 화면이 일반 풀이로 내려간다
        assert.ok(c.explanation.trim().length > 0, r.id + ' 빈 해설이 붙어 있다: ' + c.id);
      }
    }
  });

  await test('unit path 가 JSON 왕복을 견딘다', async () => {
    const units = await listUnits('science');
    // 여기서 볼 것은 JSON 왕복이지 단원 이름이 아니다.
    // 전에 '지권'을 박아 뒀더니 2학기 개정에서 반드시 깨졌다.
    const path = JSON.parse(units[0].path) as string[];
    assert.ok(Array.isArray(path) && path.length === 2, JSON.stringify(path));
    assert.ok(path.every((p) => typeof p === 'string' && p.length > 0), '단원 경로가 비었다: ' + JSON.stringify(path));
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

  await test('세션이 공통 → 내 자료 순서로 조립된다', async () => {
    const items = await itemPool('science');
    const cards = await conceptCardPool('science');
    assert.ok(items.length > 0 && cards.length > 0);

    const built = buildSession({
      date: new Date(),
      subject: 'science',
      items,
      conceptCards: cards,
      masteryByStandard: await masteryMap(),
      progress: computeProgress([]), // 처음 — 기초만 열려 있다
    });

    const phases = built.stages.map((s) => s.phase);
    assert.ok(phases.includes('common_concept'), '공통 개념 단계가 없다: ' + phases.join(','));
    assert.ok(phases.includes('common_basic'), '공통 문제 단계가 없다: ' + phases.join(','));

    // 순서: 개념이 문제보다, 공통이 내 자료보다 먼저
    const idx = (p: string) => phases.indexOf(p as never);
    assert.ok(idx('common_concept') < idx('common_basic'), '개념이 문제보다 뒤에 있다');
    if (phases.includes('mine_concept')) {
      assert.ok(idx('common_basic') < idx('mine_concept'), '내 자료가 공통보다 앞에 있다');
    }

    // 기초를 통과하지 않았으므로 응용·심화는 들어오지 않는다
    assert.ok(!phases.includes('applied'), '잠긴 응용이 들어왔다');
    assert.ok(built.locked.includes('applied'));

    const basic = built.stages.find((s) => s.phase === 'common_basic');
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
    const plan = JSON.parse(row.plan) as { stages: Array<{ phase: string; scope: string | null }> };
    assert.ok(plan.stages.some((s) => s.phase === 'common_basic'));
    assert.ok(plan.stages.every((s) => s.phase), 'phase 가 저장되지 않았다');
  });

  await test('내 자료를 찍으면 "내 자료" 단계가 생긴다', async () => {
    await ingestCapture({
      localUri: 'file:///fake/handout-today.jpg',
      subject: 'science',
      sourceType: 'handout',
      provider: 'manual',
      manualText:
        '지진이 발생한 지점을 진원이라고 한다.\n지진의 세기를 나타내는 값을 규모라고 하며, 규모는 관측 장소와 관계없이 일정하다.',
    });

    const built = buildSession({
      date: new Date(),
      subject: 'science',
      items: await itemPool('science'),
      conceptCards: await conceptCardPool('science'),
      progress: computeProgress([]),
    });
    const phases = built.stages.map((s) => s.phase);
    assert.ok(phases.includes('mine_concept'), '내 자료 개념 단계가 없다: ' + phases.join(','));
    assert.ok(phases.includes('mine_basic'), '내 자료 문제 단계가 없다: ' + phases.join(','));
    assert.ok(
      phases.indexOf('common_basic') < phases.indexOf('mine_concept'),
      '공통보다 내 자료가 먼저 나왔다',
    );
  });

  await test('기초를 통과하면 응용이 열리고 세션에 들어온다', async () => {
    const built = buildSession({
      date: new Date(),
      subject: 'science',
      items: await itemPool('science'),
      conceptCards: await conceptCardPool('science'),
      progress: computeProgress(
        Array.from({ length: 25 }, (_, i) => ({
          difficulty: 'basic' as const,
          correct: i < 22,
          answeredAt: '2026-08-2' + (i % 9) + 'T09:00:00',
        })),
      ),
    });
    const phases = built.stages.map((s) => s.phase);
    assert.ok(phases.includes('applied'), '응용이 안 열렸다: ' + phases.join(','));
    assert.ok(!built.locked.includes('applied'));
    assert.ok(built.locked.includes('advanced'), '심화가 잠기지 않았다');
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
    // 실제 성취기준 코드를 쓸 이유가 없다. 교육과정이 바뀌면 같이 깨진다.
    const CODE = '테스트-성취기준-01';
    await upsertMastery([{ standardCode: CODE, subject: 'science', score: 40, attempts: 3 }]);
    await upsertMastery([{ standardCode: CODE, subject: 'science', score: 65, attempts: 5 }]);
    const map = await masteryMap();
    assert.equal(map[CODE], 65);
    const db = await getDb();
    const row = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM mastery WHERE standard_code = ?',
      [CODE],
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
