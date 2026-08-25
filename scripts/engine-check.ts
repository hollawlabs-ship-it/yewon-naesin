/**
 * 엔진 자체 점검 — `npm run check:engine`
 *
 * expo·DB 없이 순수 함수만 돌린다. 화면을 열지 않고도
 * 빈칸 선정·오답 생성·세션 조립·간격반복이 정말 그렇게 도는지 확인한다.
 *
 * 실패하면 0이 아닌 코드로 끝난다.
 */
import assert from 'node:assert/strict';

import { findBlankCandidates, gradeBlank, maskSentence } from '../src/engine/blanks';
import { buildMcCorrect, buildMcIncorrect, generateDistractors, mathDistractors, type TrueStatement } from '../src/engine/distractors';
import {
  buildSession,
  ladderDecision,
  MAX_REMEDIAL_ROUNDS,
  planDay,
  updateSpeedFactor,
  type PoolItem,
} from '../src/engine/sessionBuilder';
import { hasFinalConsonant, josa, josaOnly } from '../src/engine/josa';
import { isDueForExam, nextReview, nowIso, ymd, REVIEW_INTERVALS } from '../src/engine/spacedRepetition';
import { computeProgress } from '../src/engine/progression';
import { classifyError } from '../src/engine/errorCause';
import { scoreStandard } from '../src/engine/mastery';
import { computeForecast, forecastCaveat, riskScore } from '../src/engine/forecast';
import { buildHeadline } from '../src/engine/reportDelivery';
import { extractTerms, splitSentences } from '../src/ingest/text';
import { worthAsking } from '../src/engine/blanks';
import { isGrounded, passesMathGate } from '../src/ai/itemGate';

let passed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log('  ✓ ' + name);
  } catch (e) {
    failures.push(name + '\n      ' + String(e).split('\n')[0]);
    console.log('  ✗ ' + name + '\n      ' + String(e).split('\n')[0]);
  }
}

function section(title: string) {
  console.log('\n' + title);
}

/* ═════════════ 문장 분리 · 용어 추출 ═════════════ */

section('ingest/text');

test('종결부호에서 문장을 끊는다 (Hermes 미지원 후방탐색 없이)', () => {
  const out = splitSentences(
    '마그마가 식어서 굳어진 암석을 화성암이라고 한다. 퇴적물이 굳어진 암석은 퇴적암이다.\n변성암은 열과 압력을 받은 암석이다.',
  );
  assert.equal(out.length, 3);
  assert.ok(out[0].endsWith('한다.'));
  assert.ok(out[2].startsWith('변성암'));
});

test('소수점을 문장 끝으로 오인하지 않는다', () => {
  const out = splitSentences('물의 밀도는 1.0 g/cm³이다. 얼음은 그보다 작다.');
  assert.equal(out.length, 2);
  assert.ok(out[0].includes('1.0'));
});

test('정의문에서 용어를 뽑는다', () => {
  const terms = extractTerms('마그마가 식어서 굳어진 암석을 화성암이라고 한다.');
  assert.ok(terms.includes('화성암'), '뽑힌 용어: ' + terms.join(','));
});

test('공백이 든 용어가 뒤 어절로 잘리지 않는다', () => {
  // 잘린 조각이 힌트로 들어가면 점수 1.0 이라 제대로 된 용어를 눌러 버리고,
  // 그 조각이 단원의 다른 문장에도 걸려 엉뚱한 곳이 빈칸이 된다.
  assert.deepEqual(extractTerms('주어 자리에 쓰이면 명사적 용법이라고 한다.'), ['명사적 용법']);
  assert.deepEqual(extractTerms('물체가 곧게 움직이는 것을 등속 직선 운동이라고 한다.'), ['등속 직선 운동']);
  assert.deepEqual(extractTerms('전체에서 차지하는 비율을 상대적 빈도라고 한다.'), ['상대적 빈도']);

  // 관형격 `의` 를 조사 경계로 쓰면 `유의`·`반의` 가 잘려 정답이 `관계` 가 된다.
  // 아무것도 묻지 않는 문항이다. 그렇다고 `식을 항` 처럼 앞 어절을 끌고 와도 안 된다.
  assert.deepEqual(extractTerms('뜻이 서로 비슷한 두 단어의 관계를 유의 관계라고 한다.'), ['유의 관계']);
  assert.deepEqual(extractTerms('수나 문자의 곱으로만 이루어진 식을 항이라고 한다.'), ['항']);
});

test('한 글자 용어에서 조사 이를 끌고 오지 않는다', () => {
  // 여기서 뽑힌 용어는 빈칸 힌트로 들어가고, 힌트는 정의문보다 점수가 높다.
  // blanks.ts 만 고치면 이쪽이 이겨서 정답이 그대로 "항이" 가 된다.
  const terms = extractTerms('수나 문자의 곱으로만 이루어진 식을 항이라고 한다.');
  assert.ok(terms.includes('항'), '뽑힌 용어: ' + terms.join(','));
  assert.ok(!terms.includes('항이'), '조사가 붙었다: ' + terms.join(','));
});

/* ═════════════ 빈칸 선정 (SPEC 3.1) ═════════════ */

section('engine/blanks');

test('무작위가 아니라 용어를 먼저 고른다', () => {
  const text = '마그마가 식어서 굳어진 암석을 화성암이라고 한다.';
  const blanks = findBlankCandidates(text, { subject: 'science', termHints: ['화성암'] });
  assert.ok(blanks.length > 0, '후보가 없다');
  assert.equal(blanks[0].kind, 'term');
  assert.equal(text.slice(blanks[0].start, blanks[0].end), '화성암');
});

test('"~이다" 같은 불용어는 빈칸으로 쓰지 않는다', () => {
  const text = '외핵은 액체 상태이다.';
  const blanks = findBlankCandidates(text, { subject: 'science' });
  for (const b of blanks) {
    assert.notEqual(text.slice(b.start, b.end), '이다');
  }
});

test('단위 붙은 수치를 잡는다', () => {
  const text = '맨틀은 지구 전체 부피의 약 80퍼센트를 차지한다.';
  const blanks = findBlankCandidates(text, { subject: 'science' });
  const num = blanks.find((b) => b.kind === 'number');
  assert.ok(num, '수치 후보가 없다');
  assert.ok(text.slice(num.start, num.end).startsWith('80'));
});

test('인과 접속어를 잡는다', () => {
  const text = '기온이 낮으면 물이 얼면서 부피가 커지기 때문에 암석이 부서진다.';
  const blanks = findBlankCandidates(text, { subject: 'science' });
  assert.ok(blanks.some((b) => b.kind === 'connective'));
});

test('빈칸끼리 겹치지 않는다', () => {
  const text = '지권은 지각, 맨틀, 외핵, 내핵의 네 층으로 구분되며 맨틀이 전체 부피의 약 80퍼센트를 차지한다.';
  const blanks = findBlankCandidates(text, { subject: 'science', max: 6 });
  for (let i = 0; i < blanks.length; i += 1) {
    for (let j = i + 1; j < blanks.length; j += 1) {
      const a = blanks[i];
      const b = blanks[j];
      assert.ok(!(a.start < b.end && b.start < a.end), `겹침: ${JSON.stringify(a)} / ${JSON.stringify(b)}`);
    }
  }
});

// 아래 세 건은 국어·사회·영어 담당이 각자 실제 문장을 쓰다가 부딪친 것이다.
// 셋 다 앱은 멀쩡해 보이면서 문항만 조용히 나빠지는 종류라, 테스트로 못박아 둔다.

test('정의문이 아닌 인과 문장도 빈칸이 잡힌다', () => {
  // 개념카드는 생기는데 문항이 영영 안 나오면, 아이는 그 문장을 읽기만 하고
  // 한 번도 테스트받지 않는다. 화면상으로는 아무 문제가 없어 보인다.
  const cases = [
    '같은 세기의 지진이라도 건물이 튼튼하게 지어진 지역일수록 피해가 대체로 작게 나타난다.',
    '위도가 높아질수록 태양 에너지가 넓은 면적에 퍼지기 때문에 기온이 낮아진다.',
  ];
  for (const text of cases) {
    const blanks = findBlankCandidates(text, { subject: 'social' });
    assert.ok(blanks.length > 0, '후보가 0개다: ' + text);
  }
});

test('두 어절 용어가 뒤 한 어절로 잘리지 않는다', () => {
  const text = '지구 내부의 힘으로 지형이 만들어지는 작용을 내적 작용이라고 한다.';
  const blanks = findBlankCandidates(text, { subject: 'science' });
  const picked = text.slice(blanks[0].start, blanks[0].end);
  assert.equal(picked, '내적 작용', '용어가 잘렸다: ' + picked);
});

test('빈칸에 조사가 딸려 들어가지 않는다', () => {
  const text = '지각판이 서로 부딪치거나 어긋나는 경계에서는 지진이 자주 일어난다.';
  const blanks = findBlankCandidates(text, { subject: 'social' });
  for (const b of blanks) {
    const w = text.slice(b.start, b.end);
    assert.ok(
      !/(에서|에게|으로|에는|이라도|일수록)$/.test(w),
      '정답에 조사가 붙었다: ' + w,
    );
  }
});

test('영어는 한국어 조사를 빈칸으로 쓰지 않는다', () => {
  // 영어 개념 문장은 설명이 한국어일 뿐 학습 대상은 영어다.
  // `을`·`는`·`가` 를 지우는 건 영어 학습에 아무 가치가 없다.
  // (국어는 조사가 실제 출제 대상이라 이 규칙을 적용하지 않는다)
  const text = '주어가 3인칭 단수이고 현재시제일 때 일반동사에는 -s 또는 -es 를 붙인다.';
  const blanks = findBlankCandidates(text, { subject: 'english', max: 4 });
  for (const b of blanks) {
    const w = text.slice(b.start, b.end);
    assert.ok(!/^(을|를|은|는|이|가|의|에|와|과|도)$/.test(w), '한국어 조사가 빈칸이 됐다: ' + w);
  }
});

test('정의문의 "이라고"에서 조사 이가 정답에 붙지 않는다', () => {
  // 아이가 "항"이라고 쓰면 틀렸다는 말을 듣던 자리다.
  const text = '수나 문자의 곱으로만 이루어진 식을 항이라고 한다.';
  const blanks = findBlankCandidates(text, { subject: 'math' });
  const picked = text.slice(blanks[0].start, blanks[0].end);
  assert.equal(picked, '항', '정답에 조사가 붙었다: ' + picked);
});

test('받침 없는 말에서는 이를 떼지 않는다', () => {
  // "비라고 한다"의 비 는 원래 받침이 없어 이라고 가 아니라 라고 를 쓴다.
  // 규칙을 뒤집어 적용하면 멀쩡한 용어가 잘린다.
  const text = '대기 중의 수증기가 응결해 떨어지는 것을 강수라고 한다.';
  const blanks = findBlankCandidates(text, { subject: 'science' });
  const picked = text.slice(blanks[0].start, blanks[0].end);
  assert.equal(picked, '강수', '용어가 잘렸다: ' + picked);
});

test('빈칸 괄호가 줄바꿈으로 쪼개지지 않는다', () => {
  // 폰에서 쓰는 앱이라 좁은 화면이 기본이다. 일반 공백이면
  // "…물리적 (" / ")가 활발하다" 로 갈라진다.
  const text = '암석이 잘게 부서지는 현상을 물리적 풍화라고 한다.';
  const blanks = findBlankCandidates(text, { subject: 'science' });
  const { stem } = maskSentence(text, blanks[0]);
  const open = stem.indexOf('(');
  const close = stem.indexOf(')');
  assert.ok(open >= 0 && close > open, '괄호가 없다: ' + stem);
  assert.ok(!/ /.test(stem.slice(open, close + 1)), '괄호 안에 줄바꿈 가능한 공백이 있다');
});

test('마스킹하면 답이 발문에서 사라진다', () => {
  const text = '마그마가 식어서 굳어진 암석을 화성암이라고 한다.';
  const blanks = findBlankCandidates(text, { subject: 'science', termHints: ['화성암'] });
  const { stem, answer } = maskSentence(text, blanks[0]);
  assert.equal(answer, '화성암');
  assert.ok(!stem.includes('화성암'), '발문에 답이 남아 있다: ' + stem);
  assert.ok(stem.includes('('));
});

test('채점은 조사 차이를 봐주고 다른 단어는 안 봐준다', () => {
  assert.equal(gradeBlank('화성암', '화성암'), true);
  assert.equal(gradeBlank(' 화성암 ', '화성암'), true);
  assert.equal(gradeBlank('화성암을', '화성암'), true);
  assert.equal(gradeBlank('퇴적암', '화성암'), false);
  assert.equal(gradeBlank('', '화성암'), false);
});

/* ═════════════ 오답 선택지 (SPEC 3.2) ═════════════ */

section('engine/distractors');

const span = { captureId: 'cap1', start: 0, end: 10 };

test('범위 표현을 뒤집는다 (scope_error)', () => {
  const st: TrueStatement = { text: '모든 화성암은 마그마가 식어서 만들어진다.', sourceSpan: span };
  const ds = generateDistractors(st, 'science', 3);
  const scope = ds.find((d) => d.rule === 'scope_error');
  assert.ok(scope, '규칙: ' + ds.map((d) => d.rule).join(','));
  assert.ok(scope.text.includes('일부'));
});

test('인접 개념으로 치환한다 (concept_confusion)', () => {
  const st: TrueStatement = {
    text: '등압선은 기압이 같은 지점을 이은 선이다.',
    sourceSpan: span,
    siblingTerms: ['등압선', '등온선'],
  };
  const ds = generateDistractors(st, 'science', 3);
  const cc = ds.find((d) => d.rule === 'concept_confusion');
  assert.ok(cc, '규칙: ' + ds.map((d) => d.rule).join(','));
  assert.equal(cc.mutation.from, '등압선');
  assert.equal(cc.mutation.to, '등온선');
});

test('수치를 한 눈금 옮긴다 (numeric_distortion)', () => {
  const st: TrueStatement = { text: '맨틀은 부피의 약 80퍼센트를 차지한다.', sourceSpan: span };
  const ds = generateDistractors(st, 'science', 5);
  const num = ds.find((d) => d.rule === 'numeric_distortion');
  assert.ok(num, '규칙: ' + ds.map((d) => d.rule).join(','));
  assert.notEqual(num.mutation.to, '80');
  assert.ok(!num.text.includes('80퍼'), '수치가 안 바뀌었다: ' + num.text);
});

test('오답은 원문과 반드시 달라진다', () => {
  const st: TrueStatement = { text: '모든 화성암은 마그마가 식어서 만들어진다.', sourceSpan: span };
  for (const d of generateDistractors(st, 'science', 5)) {
    assert.notEqual(d.text.trim(), st.text.trim());
  }
});

test('mc_correct: 정답 1 + 오답 3, 정답에 근거가 붙는다', () => {
  const st: TrueStatement = {
    text: '모든 등압선은 기압이 같은 지점을 이은 선이고 간격이 좁을수록 바람이 강하다.',
    sourceSpan: span,
    siblingTerms: ['등압선', '등온선'],
  };
  const built = buildMcCorrect(st, 'science');
  assert.ok(built, '문항을 만들지 못했다');
  assert.equal(built.choices.length, 4);
  const answer = built.choices.find((c) => c.id === built.answerId);
  assert.ok(answer?.sourceSpan, '정답에 sourceSpan이 없다 (규칙 4 위반)');
  const wrong = built.choices.filter((c) => c.id !== built.answerId);
  assert.equal(wrong.length, 3);
  for (const w of wrong) assert.ok(w.distractorRule, '오답에 규칙 표시가 없다');
});

test('mc_incorrect: 나머지 3개가 전부 원문 근거를 가진 참 진술이다', () => {
  const truths: TrueStatement[] = [
    { text: '모든 화성암은 마그마가 식어서 만들어진다.', sourceSpan: { ...span, start: 0 }, siblingTerms: ['화성암', '퇴적암'] },
    { text: '퇴적암에서는 층리와 화석이 나타난다.', sourceSpan: { ...span, start: 30 } },
    { text: '변성암은 높은 열과 압력을 받아 성질이 변한 암석이다.', sourceSpan: { ...span, start: 60 } },
    { text: '지권은 지각, 맨틀, 외핵, 내핵으로 구분된다.', sourceSpan: { ...span, start: 90 } },
  ];
  const built = buildMcIncorrect(truths, 'science');
  assert.ok(built, '문항을 만들지 못했다');
  assert.equal(built.choices.length, 4);
  for (const c of built.choices) {
    if (c.id === built.answerId) {
      assert.ok(c.distractorRule, '정답(틀린 진술)에 규칙 표시가 없다');
    } else {
      assert.ok(c.sourceSpan, '참 진술에 sourceSpan이 없다 (규칙 4 위반): ' + c.text);
    }
  }
});

test('근거 없는 진술은 mc_incorrect에 쓰이지 않는다 (규칙 4)', () => {
  const truths = [
    { text: '모든 화성암은 마그마가 식어서 만들어진다.', sourceSpan: span },
    { text: '퇴적암에서는 층리가 나타난다.', sourceSpan: undefined },
    { text: '변성암은 열과 압력을 받는다.', sourceSpan: undefined },
    { text: '지권은 네 층이다.', sourceSpan: undefined },
  ] as unknown as TrueStatement[];
  assert.equal(buildMcIncorrect(truths, 'science'), null);
});

test('선택지 순서는 언제 봐도 같다', () => {
  const st: TrueStatement = {
    text: '모든 등압선은 기압이 같은 지점을 이은 선이고 간격이 좁을수록 바람이 강하다.',
    sourceSpan: span,
    siblingTerms: ['등압선', '등온선'],
  };
  const a = buildMcCorrect(st, 'science');
  const b = buildMcCorrect(st, 'science');
  assert.deepEqual(a?.choices.map((c) => c.text), b?.choices.map((c) => c.text));
});

test('수학 오답은 계산 실수를 재현한다', () => {
  const ds = mathDistractors(-1);
  const rules = ds.map((d) => d.rule);
  assert.ok(rules.includes('sign_error'));
  assert.ok(rules.includes('off_by_one'));
  for (const d of ds) assert.notEqual(d.value, -1);
});

/* ═════════════ 세션 조립 (SPEC 1·2) ═════════════ */

section('engine/sessionBuilder');

test('요일 로테이션이 SPEC 2 표와 맞는다', () => {
  const mon = planDay({ date: new Date('2026-08-24T09:00:00'), capturedToday: [], daysToExam: null }); // 월
  assert.deepEqual(mon.subjects, ['math', 'korean']);
  assert.equal(mon.totalSec, 1800 + 900); // 45분

  const tue = planDay({ date: new Date('2026-08-25T09:00:00'), capturedToday: [], daysToExam: null }); // 화
  assert.deepEqual(tue.subjects, ['english', 'science']);
  assert.equal(tue.totalSec, 1800); // 30분
});

test('오늘 찍은 과목이 로테이션보다 앞선다', () => {
  const tue = planDay({ date: new Date('2026-08-25T09:00:00'), capturedToday: ['social'], daysToExam: null });
  assert.equal(tue.subjects[0], 'social');
  assert.deepEqual(tue.promoted, ['social']);
  assert.ok(tue.note?.includes('사회'));
});

test('일요일은 쉬는 날, 단 찍은 게 있으면 연다', () => {
  const sun = planDay({ date: new Date('2026-08-23T09:00:00'), capturedToday: [], daysToExam: null });
  assert.equal(sun.mode, 'rest');
  const sunWithCapture = planDay({ date: new Date('2026-08-23T09:00:00'), capturedToday: ['science'], daysToExam: null });
  assert.notEqual(sunWithCapture.mode, 'rest');
});

test('D-21에 시험대비 모드로 자동 전환되고 5과목 90분이 된다', () => {
  const p = planDay({ date: new Date('2026-08-25T09:00:00'), capturedToday: [], daysToExam: 21 });
  assert.equal(p.mode, 'exam');
  assert.equal(p.subjects.length, 5);
  assert.equal(p.totalSec, 900 * 4 + 1800); // 90분
});

test('시험대비 안내는 실제로 도는 과목만 말한다', () => {
  const all = planDay({ date: new Date('2026-08-25T09:00:00'), capturedToday: [], daysToExam: 11 });
  assert.ok(all.note?.includes('5과목 전량'), all.note ?? '');

  // 한 과목만 켠 상태에서 "5과목 전량"이라고 적으면 화면이 거짓말을 한다
  const one = planDay({
    date: new Date('2026-08-25T09:00:00'),
    capturedToday: [],
    daysToExam: 11,
    enabledSubjects: ['science'],
  });
  assert.deepEqual(one.subjects, ['science']);
  assert.ok(!one.note?.includes('5과목'), one.note ?? '');
  assert.ok(one.note?.includes('과학'), one.note ?? '');
  assert.ok(one.note?.includes('D-11'), one.note ?? '');

  const none = planDay({
    date: new Date('2026-08-25T09:00:00'),
    capturedToday: [],
    daysToExam: 11,
    enabledSubjects: [],
  });
  assert.equal(none.totalSec, 0);
  assert.ok(!none.note?.includes('5과목'), none.note ?? '');
});

test('v0.1은 과학만 켜면 과학만 나온다', () => {
  const p = planDay({
    date: new Date('2026-08-24T09:00:00'),
    capturedToday: [],
    daysToExam: null,
    enabledSubjects: ['science'],
  });
  assert.deepEqual(p.subjects, []);
});

const now = new Date('2026-08-22T09:00:00');

function poolItem(over: Partial<PoolItem> & { id: string }): PoolItem {
  return {
    subject: 'science',
    standardCode: '9과-01',
    difficulty: 'basic',
    format: 'blank',
    targetTimeSec: 30,
    emphasisScore: 0,
    exposureCount: 0,
    reviewStage: 0,
    nextDue: null,
    createdAt: now.toISOString(),
    scope: 'common',
    verified: true,
    ...over,
  };
}

test('예산을 넘겨 담지 않는다 — 세션에는 끝이 있다', () => {
  const items = Array.from({ length: 200 }, (_, i) =>
    poolItem({ id: 'i' + i, standardCode: '9과-' + (i % 7), difficulty: 'basic' }),
  );
  const built = buildSession({ date: now, subject: 'science', items, conceptCards: [] });
  const basic = built.stages.find((s) => s.stage === 'basic');
  assert.ok(basic);
  assert.ok(basic.estimatedSec <= basic.budgetSec, `${basic.estimatedSec} > ${basic.budgetSec}`);
  assert.equal(basic.budgetSec, 240); // SPEC 1 국·영·사·과 basic
});

test('미검증 수학 문항은 절대 출제되지 않는다 (규칙 3)', () => {
  const items = [
    poolItem({ id: 'm1', subject: 'math', verified: false }),
    poolItem({ id: 'm2', subject: 'math', verified: false }),
  ];
  const built = buildSession({ date: now, subject: 'math', items, conceptCards: [] });
  const all = built.stages.flatMap((s) => s.itemIds);
  assert.deepEqual(all, []);
  assert.ok(built.notes.some((n) => n.includes('미검증')));
});

test('밀린 복습 문항이 새 문항보다 먼저 나온다', () => {
  const items = [
    poolItem({ id: 'fresh', nextDue: null, createdAt: now.toISOString() }),
    poolItem({ id: 'overdue', nextDue: '2026-08-01', reviewStage: 0, createdAt: '2026-07-01T00:00:00.000Z' }),
  ];
  const built = buildSession({ date: now, subject: 'science', items, conceptCards: [] });
  const basic = built.stages.find((s) => s.stage === 'basic');
  assert.equal(basic?.itemIds[0], 'overdue');
});

test('같은 성취기준을 연달아 놓지 않는다', () => {
  const items = [
    poolItem({ id: 'a1', standardCode: 'S1' }),
    poolItem({ id: 'a2', standardCode: 'S1' }),
    poolItem({ id: 'b1', standardCode: 'S2' }),
    poolItem({ id: 'b2', standardCode: 'S2' }),
  ];
  const built = buildSession({ date: now, subject: 'science', items, conceptCards: [] });
  const ids = built.stages.find((s) => s.stage === 'basic')?.itemIds ?? [];
  assert.ok(ids.length >= 2);
  const byId = new Map(items.map((i) => [i.id, i.standardCode]));
  assert.notEqual(byId.get(ids[0]), byId.get(ids[1]));
});

test('시험지 분석 비율이 유형 선택을 실제로 움직인다 (SPEC 12)', () => {
  const items = [
    ...Array.from({ length: 20 }, (_, i) => poolItem({ id: 'blank' + i, format: 'blank', standardCode: 'S' + i })),
    ...Array.from({ length: 20 }, (_, i) => poolItem({ id: 'step' + i, format: 'step', standardCode: 'T' + i })),
  ];
  const without = buildSession({ date: now, subject: 'science', items, conceptCards: [] });
  const withTarget = buildSession({
    date: now,
    subject: 'science',
    items,
    conceptCards: [],
    formatTarget: { step: 0.9, blank: 0.1 },
  });
  const stepCount = (b: typeof without) =>
    (b.stages.find((s) => s.stage === 'basic')?.itemIds ?? []).filter((id) => id.startsWith('step')).length;
  assert.ok(stepCount(withTarget) > stepCount(without), `보정 전 ${stepCount(without)} / 후 ${stepCount(withTarget)}`);
  assert.ok(withTarget.notes.some((n) => n.includes('시험지 분석')));
});

const ladder = (over: Partial<Parameters<typeof ladderDecision>[0]>) =>
  ladderDecision({
    phase: 'common_basic',
    nextPhase: 'mine_concept',
    basicCorrect: 6,
    basicAnswered: 6,
    correct: 6,
    answered: 6,
    remainingSec: 600,
    nextItemSec: 40,
    ...over,
  });

test('기초 안에서는 중간에 막지 않는다 (공통 → 내 자료)', () => {
  // 공통 문제를 반쯤 틀렸어도 오늘 찍은 유인물은 봐야 한다
  const d = ladder({ nextPhase: 'mine_concept', basicCorrect: 3, basicAnswered: 6 });
  assert.equal(d.kind, 'advance');
});

test('기초 70% 미만이면 응용 관문에서 막힌다', () => {
  const d = ladder({ phase: 'mine_basic', nextPhase: 'applied', basicCorrect: 3, basicAnswered: 6 });
  assert.equal(d.kind, 'remedial');
});

test('기초 70% 이상이면 응용으로 넘어간다', () => {
  const d = ladder({ phase: 'mine_basic', nextPhase: 'applied', basicCorrect: 5, basicAnswered: 6 });
  assert.equal(d.kind, 'advance');
});

test('응용 85% 이상이면 심화를 한 문항 더 준다', () => {
  const d = ladder({ phase: 'applied', nextPhase: 'advanced', correct: 6, answered: 6 });
  assert.equal(d.kind, 'advance');
  assert.equal(d.kind === 'advance' ? d.extraItems : -1, 1);
});

test('기초를 계속 틀려도 세션은 끝난다 — 다시 보기 무한 반복 금지 (규칙 6)', () => {
  // 행정실이 영어에서 관측: 남은 문항 7 → 13 → 7 → 13 순환.
  // useSession.next() 는 remedial 을 받으면 틀린 문항으로 basic 단계를 하나 끼워 넣고,
  // 그 단계가 끝나면 다시 같은 관문(다음 = applied)에 도착한다. 성적이 안 오르면
  // 판정도 같아서, 예산이 바닥날 때까지 같은 화면이 돈다.
  //
  // 아래는 그 루프를 그대로 돌린다. 아이는 기초를 계속 30%만 맞힌다.
  let remedialRounds = 0;
  let guard = 0;
  let action = ladder({ phase: 'mine_basic', nextPhase: 'applied', basicCorrect: 3, basicAnswered: 10, remedialRounds });

  while (action.kind === 'remedial') {
    remedialRounds = action.round;
    guard += 1;
    assert.ok(guard <= 5, '다시 보기가 ' + guard + '회 반복돼도 끝나지 않는다');
    action = ladder({ phase: 'mine_basic', nextPhase: 'applied', basicCorrect: 3, basicAnswered: 10, remedialRounds });
  }

  assert.equal(remedialRounds, MAX_REMEDIAL_ROUNDS, '보충 횟수: ' + remedialRounds);
  // 억지로 응용에 통과시키지도 않는다. 정직한 출구는 "오늘은 여기까지"다.
  assert.equal(action.kind, 'finish');
  assert.ok(action.kind === 'finish' && action.message.includes('내일'), action.kind === 'finish' ? action.message : '');
});

test('보충하고 정답률이 오르면 응용으로 넘어간다', () => {
  const d = ladder({ phase: 'mine_basic', nextPhase: 'applied', basicCorrect: 8, basicAnswered: 10, remedialRounds: 1 });
  assert.equal(d.kind, 'advance');
});

test('기초 표본이 적으면 정답률로 막지 않는다', () => {
  // 2문항 중 1개 틀린 걸 "기초 50%"라고 부르면 그 숫자가 거짓말이다.
  const d = ladder({ phase: 'mine_basic', nextPhase: 'applied', basicCorrect: 1, basicAnswered: 2 });
  assert.equal(d.kind, 'advance');
  const enough = ladder({ phase: 'mine_basic', nextPhase: 'applied', basicCorrect: 2, basicAnswered: 4 });
  assert.equal(enough.kind, 'remedial');
});

test('사다리 문구의 조사가 맞는다', () => {
  const d = ladder({ phase: 'mine_basic', nextPhase: 'applied', basicCorrect: 0, basicAnswered: 10 });
  assert.ok(d.kind === 'remedial' && d.message.includes('0%예요'), d.kind === 'remedial' ? d.message : d.kind);
  assert.ok(d.kind === 'remedial' && !d.message.includes('0%이에요'));
});

test('심화는 강제되지 않는다 — 시간이 모자라면 내일로', () => {
  const d = ladder({ phase: 'applied', nextPhase: 'advanced', remainingSec: 10, nextItemSec: 90 });
  assert.equal(d.kind, 'finish');
  assert.ok(d.kind === 'finish' && d.message.includes('내일'));
});

/* ═════════════ 단계 진행 (SPEC 1.5) ═════════════ */

section('engine/progression');

const att = (difficulty: 'basic' | 'applied' | 'advanced', n: number, correctN: number) =>
  Array.from({ length: n }, (_, i) => ({
    difficulty,
    correct: i < correctN,
    answeredAt: '2026-08-' + String(10 + Math.floor(i / 10)).padStart(2, '0') + 'T09:00:00',
  }));

test('처음에는 기초만 열려 있다', () => {
  const p = computeProgress([]);
  assert.equal(p.level, 'basic');
  assert.equal(p.appliedUnlocked, false);
  assert.equal(p.advancedUnlocked, false);
});

test('많이 풀어도 정답률이 낮으면 응용이 안 열린다', () => {
  const p = computeProgress(att('basic', 30, 15)); // 50%
  assert.equal(p.appliedUnlocked, false);
  assert.ok(p.nextStepLabel.includes('정답률'), p.nextStepLabel);
});

test('정답률이 높아도 표본이 적으면 응용이 안 열린다', () => {
  const p = computeProgress(att('basic', 5, 5)); // 100% but only 5
  assert.equal(p.appliedUnlocked, false);
  assert.ok(p.nextStepLabel.includes('15문항'), p.nextStepLabel);
});

test('표본과 정답률을 둘 다 채우면 응용이 열린다', () => {
  const p = computeProgress(att('basic', 25, 22)); // 88%
  assert.equal(p.appliedUnlocked, true);
  assert.equal(p.advancedUnlocked, false);
  assert.equal(p.level, 'applied');
});

test('응용까지 통과해야 심화가 열린다', () => {
  const p = computeProgress([...att('basic', 25, 22), ...att('applied', 20, 18)]);
  assert.equal(p.advancedUnlocked, true);
  assert.equal(p.level, 'advanced');
});

test('잠긴 단계는 세션에 아예 들어가지 않는다', () => {
  const items = [
    ...Array.from({ length: 10 }, (_, i) => poolItem({ id: 'b' + i, difficulty: 'basic', standardCode: 'S' + i })),
    ...Array.from({ length: 10 }, (_, i) => poolItem({ id: 'a' + i, difficulty: 'applied', standardCode: 'T' + i })),
  ];
  const locked = buildSession({
    date: now,
    subject: 'science',
    items,
    conceptCards: [],
    progress: computeProgress([]),
  });
  assert.ok(locked.locked.includes('applied'));
  assert.ok(!locked.stages.some((s) => s.stage === 'applied'), '잠긴 응용이 세션에 들어갔다');

  const open = buildSession({
    date: now,
    subject: 'science',
    items,
    conceptCards: [],
    progress: computeProgress(att('basic', 25, 22)),
  });
  assert.ok(open.stages.some((s) => s.stage === 'applied'), '열린 응용이 세션에 없다');
});

test('속도 계수는 표본이 적으면 안 움직인다', () => {
  assert.equal(updateSpeedFactor(1, [{ elapsedSec: 60, targetTimeSec: 30 }]), 1);
  const next = updateSpeedFactor(1, Array.from({ length: 8 }, () => ({ elapsedSec: 60, targetTimeSec: 30 })));
  assert.ok(next > 1 && next <= 1.8, '보정값: ' + next);
});

test('해금 안내 문구의 조사가 맞는다', () => {
  const p = computeProgress(att('basic', 30, 15)); // 50%
  assert.ok(p.nextStepLabel.includes('80%가 되면'), p.nextStepLabel);
  assert.ok(!p.nextStepLabel.includes('80%이 되면'), p.nextStepLabel);
});

/* ═════════════ 조사 (읽는 소리 기준) ═════════════ */

section('engine/josa');

test('받침 있는 말 뒤에는 이/은/을, 없는 말 뒤에는 가/는/를', () => {
  assert.equal(josa('수학', '이'), '수학이');
  assert.equal(josa('사회', '이'), '사회가');
  assert.equal(josa('국어', '은'), '국어는');
  assert.equal(josa('과학', '은'), '과학은');
  assert.equal(josa('책', '을'), '책을');
  assert.equal(josa('문제', '을'), '문제를');
});

test('숫자는 글자가 아니라 읽는 소리로 판단한다', () => {
  // 0 영 · 1 일 · 3 삼 · 6 육 · 7 칠 · 8 팔 → 받침 / 2 4 5 9 → 받침 없음
  for (const d of ['0', '1', '3', '6', '7', '8']) assert.equal(hasFinalConsonant(d), true, d);
  for (const d of ['2', '4', '5', '9']) assert.equal(hasFinalConsonant(d), false, d);
  assert.equal(josa('3', '이'), '3이');
  assert.equal(josa('2', '이'), '2가');
});

test('%로 끝나면 "퍼센트"로 읽는다 — 앞 숫자를 보지 않는다', () => {
  assert.equal(josa('80%', '이'), '80%가');
  assert.equal(josa('0%', '이에요'), '0%예요');
  assert.equal(josa('62%', '이에요'), '62%예요');
});

test('판단할 수 없는 말은 받침 없는 쪽으로 붙인다', () => {
  assert.equal(hasFinalConsonant('sign_error'), null);
  assert.equal(josa('sign_error', '이'), 'sign_error가');
  assert.equal(hasFinalConsonant(''), null);
});

/* ═════════════ 간격 반복 (SPEC 6) ═════════════ */

section('engine/spacedRepetition');

test('1 → 3 → 7 → 16 → 35 로 올라간다', () => {
  assert.deepEqual([...REVIEW_INTERVALS], [1, 3, 7, 16, 35]);
  let state = { reviewStage: 0, nextDue: null as string | null };
  const seen: string[] = [];
  let day = new Date('2026-08-22T09:00:00');
  for (let i = 0; i < 4; i += 1) {
    state = nextReview(state, true, day);
    seen.push(state.nextDue!);
    day = new Date(Date.parse(state.nextDue! + 'T09:00:00'));
  }
  assert.deepEqual(seen, ['2026-08-25', '2026-09-01', '2026-09-17', '2026-10-22']);
});

test('틀리면 1일로 리셋된다 — 폐기하지 않는다', () => {
  const after = nextReview({ reviewStage: 3, nextDue: '2026-09-01' }, false, new Date('2026-08-22T09:00:00'));
  assert.equal(after.reviewStage, 0);
  assert.equal(after.nextDue, '2026-08-23');
});

test('시험 D-7 이내면 미숙달 항목을 전부 끌어온다', () => {
  const far = { reviewStage: 2, nextDue: '2026-12-31' };
  assert.equal(isDueForExam(far, null, new Date('2026-08-22T09:00:00')), false);
  assert.equal(isDueForExam(far, 5, new Date('2026-08-22T09:00:00')), true);
});

test('저장 시각과 ymd()가 같은 날을 가리킨다 (UTC 어긋남 회귀)', () => {
  // toISOString()(UTC)을 쓰면 UTC+9에서 오전 9시 이전에 찍은 캡처가
  // "어제"로 저장돼 홈의 "오늘 찍은 자료"에서 통째로 사라졌다.
  assert.equal(nowIso().slice(0, 10), ymd(new Date()));
  assert.ok(!nowIso().endsWith('Z'), 'UTC 표기가 남아 있다');

  // 자정 직후·자정 직전 어느 쪽에서도 어긋나지 않아야 한다
  for (const t of ['2026-08-22T00:05:00', '2026-08-22T23:55:00']) {
    const d = new Date(t);
    assert.equal(nowIso(d).slice(0, 10), ymd(d), t);
  }
});

/* ═════════════ 오답 원인 5분류 (SPEC 5) ═════════════ */

section('engine/errorCause');

const baseSignals = {
  format: 'blank' as const,
  chosenRule: null,
  choseTrueStatement: false,
  elapsedSec: 30,
  targetTimeSec: 30,
  timedOut: false,
  recentWrongOnStandard: 0,
  hasPassage: false,
  correctOnPlainVariant: false,
};

test('미응답은 timeout — 못 푼 것과 틀린 것은 다르다', () => {
  assert.equal(classifyError({ ...baseSignals, timedOut: true, recentWrongOnStandard: 5 }).cause, 'timeout');
});

test('부호 실수를 빨리 고르면 calc_slip', () => {
  const v = classifyError({ ...baseSignals, chosenRule: 'sign_error', elapsedSec: 5, targetTimeSec: 40 });
  assert.equal(v.cause, 'calc_slip');
  assert.ok(v.prescription.includes('드릴'));
});

test('"옳지 않은 것"에서 참 진술을 고르면 careless', () => {
  const v = classifyError({ ...baseSignals, format: 'mc_incorrect', choseTrueStatement: true });
  assert.equal(v.cause, 'careless');
});

test('문장제에서만 틀리면 misread', () => {
  const v = classifyError({ ...baseSignals, hasPassage: true, correctOnPlainVariant: true });
  assert.equal(v.cause, 'misread');
});

test('반복 오답 + 긴 소요시간이면 concept_gap', () => {
  const v = classifyError({ ...baseSignals, recentWrongOnStandard: 3, elapsedSec: 90, targetTimeSec: 30 });
  assert.equal(v.cause, 'concept_gap');
  assert.ok(v.confidence >= 0.75);
});

test('신호가 약하면 concept_gap으로 밀지 않는다', () => {
  const v = classifyError({ ...baseSignals });
  assert.notEqual(v.cause, 'concept_gap');
  assert.ok(v.confidence < 0.6);
});

/* ═════════════ 숙달도 ═════════════ */

section('engine/mastery');

test('한 번 맞히고 100점이 되지 않는다', () => {
  const s = scoreStandard([{ correct: true, answeredAt: '2026-08-22T09:00:00.000Z', elapsedSec: 20 }], now);
  assert.ok(s > 0 && s < 60, '점수: ' + s);
});

test('오래 안 보면 점수가 감쇠한다', () => {
  const attempts = Array.from({ length: 5 }, () => ({ correct: true, answeredAt: '2026-08-22T09:00:00.000Z', elapsedSec: 20 }));
  const fresh = scoreStandard(attempts, new Date('2026-08-22T09:00:00'));
  const stale = scoreStandard(attempts, new Date('2026-09-19T09:00:00')); // 28일 = 반감기 2회
  assert.ok(stale < fresh / 3, `fresh ${fresh} / stale ${stale}`);
});

/* ═════════════ 학부모 리포트 (SPEC 11) ═════════════ */

section('engine/reportDelivery');

test('한 줄 요약이 "수학가" 라고 쓰지 않는다', () => {
  const headline = buildHeadline({
    periodStart: '2026-08-17',
    periodEnd: '2026-08-23',
    activity: { daysCompleted: 4, daysPlanned: 6, totalMinutes: 150, streak: 2, byWeekday: [] },
    mastery: [
      { subject: 'math', score: 41, delta: -2 },
      { subject: 'science', score: 70, delta: 1 },
    ],
    causeMix: [],
    weakStandards: [],
    nextWeek: { rotation: [], focusUnits: [] },
  });
  assert.ok(headline.includes('수학이 계속'), headline);
});

/* ═════════════ 출제 예상 (SPEC 7.2) ═════════════ */

section('engine/forecast');

test('확률 높고 숙달도 낮은 단원이 위험 1순위', () => {
  const f = computeForecast([
    { unitId: 'u1', unitPath: ['I', '1'], subject: 'science', weeklyHours: 3, notePages: 10, emphasisHits: 8, pastExamFreq: 0.9, mastery: 20 },
    { unitId: 'u2', unitPath: ['I', '2'], subject: 'science', weeklyHours: 3, notePages: 10, emphasisHits: 8, pastExamFreq: 0.9, mastery: 95 },
    { unitId: 'u3', unitPath: ['I', '3'], subject: 'science', weeklyHours: 1, notePages: 1, emphasisHits: 0, pastExamFreq: 0, mastery: 20 },
  ]);
  const ranked = [...f].sort((a, b) => riskScore(b) - riskScore(a));
  assert.equal(ranked[0].unitId, 'u1');
});

test('가중치 합이 1이고 만점이면 확률도 1', () => {
  const f = computeForecast([
    { unitId: 'u1', unitPath: ['I'], subject: 'science', weeklyHours: 3, notePages: 5, emphasisHits: 4, pastExamFreq: 1, mastery: 0 },
  ]);
  assert.equal(f[0].probability, 1);
});

test('근거가 없으면 없다고 말한다 — 랜덤을 예상이라 부르지 않는다', () => {
  const f = computeForecast([
    { unitId: 'u1', unitPath: ['I'], subject: 'science', weeklyHours: 3, notePages: 5, emphasisHits: 0, pastExamFreq: 0, mastery: 50 },
  ]);
  const caveat = forecastCaveat(f);
  assert.ok(caveat && caveat.includes('근거'), '경고 문구: ' + caveat);
});

/* ═════════════ 결과 ═════════════ */

console.log('\n' + '─'.repeat(56));
/* ═════════════ 빈칸 정책 · 문항 생성 관문 ═════════════ */

section('생성 관문');

test('2순위 빈칸은 값어치가 있을 때만 낸다', () => {
  const strong = { start: 0, end: 3, kind: 'term' as const, score: 0.9, reason: 't' };
  const weak = { start: 5, end: 6, kind: 'morpheme' as const, score: 0.3, reason: 'm' };
  const also = { start: 5, end: 8, kind: 'term' as const, score: 0.7, reason: 't2' };

  assert.equal(worthAsking([]).length, 0);
  // 1순위는 점수가 낮아도 낸다 — 그 문장의 유일한 물음이다
  assert.equal(worthAsking([weak]).length, 1);
  assert.equal(worthAsking([strong, weak]).length, 1, '조사 2순위가 문항이 됐다');
  assert.equal(worthAsking([strong, also]).length, 2);
});

test('근거 없는 생성 문항은 버린다 (규칙 4)', () => {
  const concepts = ['빛이 꺾이는 현상을 굴절이라고 한다.', '볼록 렌즈는 빛을 모은다.'];
  const mk = (fromConcept: string) => ({
    difficulty: 'applied' as const,
    format: 'mc_incorrect' as const,
    stem: '옳지 않은 것은?',
    choices: [
      { text: 'a', fromConcept },
      { text: 'b', fromConcept: concepts[1] },
      { text: 'c', rule: 'scope_error' as const },
      { text: 'd', rule: 'partial_truth' as const },
    ],
    answerIndex: 2,
    solutionSteps: ['s'],
    targetTimeSec: 55,
    skillTags: [],
    truthBasis: 'concept' as const,
  });

  // 원문 그대로면 통과
  assert.equal(isGrounded(mk(concepts[0]), concepts), true);
  // 요약·변형된 인용은 근거가 아니다. 통과시키면 아이가 유인물에 없는 문장을 근거로 읽는다.
  assert.equal(isGrounded(mk('빛이 꺾이는 것을 굴절이라 한다'), concepts), false);
});

test('수학은 계산 문항을 생성으로 통과시키지 않는다 (규칙 3)', () => {
  const base = {
    difficulty: 'applied' as const,
    format: 'short' as const,
    stem: 'x 를 구하시오',
    answer: '4',
    solutionSteps: ['s'],
    targetTimeSec: 55,
    skillTags: [],
  };
  assert.equal(passesMathGate({ ...base, truthBasis: 'computed' }, 'math'), false);
  assert.equal(passesMathGate({ ...base, truthBasis: 'concept' }, 'math'), true);
  // 다른 과목은 계산 관문 대상이 아니다
  assert.equal(passesMathGate({ ...base, truthBasis: 'computed' }, 'science'), true);
});

test('조사만 떼어 쓸 때 앞말이 두 번 나오지 않는다', () => {
  // 실제로 `적은 답은 "5"5였어요` 가 화면에 떴다. josa() 는 앞말까지 붙여 준다.
  assert.equal(josa('5', '이었'), '5였');
  assert.equal(josaOnly('5', '이었'), '였');
  assert.equal(josaOnly('3', '이었'), '이었'); // 3 은 받침이 있다 (삼)
  assert.equal('"' + '5' + '"' + josaOnly('5', '이었') + '어요.', '"5"였어요.');
});

if (failures.length) {
  console.log(`실패 ${failures.length}건 / 통과 ${passed}건\n`);
  for (const f of failures) console.log('  ✗ ' + f);
  process.exit(1);
}
console.log(`전부 통과 — ${passed}건`);
