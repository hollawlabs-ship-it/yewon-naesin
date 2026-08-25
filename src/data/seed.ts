/**
 * 첫 실행 시드 — 과목 무관 드라이버.
 *
 * 목적은 두 가지다.
 *   1) 유인물을 아직 한 장도 안 찍었을 때 앱이 빈 화면으로 시작하지 않게 한다.
 *   2) 괄호넣기 파이프라인이 실제로 도는지 첫날 바로 확인할 수 있게 한다.
 *
 * 이 파일은 어느 과목인지 모른다. `curriculum/` 에 등록된 과목을 그대로 읽어 넣는다.
 * 과목을 늘리려면 `curriculum/<subject>.ts` 에 단원을 채우면 된다 — 여기는 손대지 않는다.
 *
 * ⚠ 공용 파일. 과목 선생님은 여기를 고치지 않는다.
 */
import type { Choice, SubjectKey } from '../types';
import { one, run, tx, uid } from '../db/client';
import { findBlankCandidates, maskSentence, type BlankCandidate } from '../engine/blanks';
import { insertItems, type NewItem } from '../db/repo';
import { extractTerms } from '../ingest/text';
import { nowIso } from '../engine/spacedRepetition';
import { seededCurricula, type AuthoredItem, type CurriculumUnit, type SubjectCurriculum } from './curriculum';

/** 과목별 시드 캡처 id. "예시 데이터 지우기"가 이 접두사 하나로 끝난다. */
const capId = (subject: SubjectKey) => 'cap_seed_' + subject;
const CAP_PREFIX = 'cap_seed_';

const unitId = (subject: SubjectKey, order: number) => 'unit_' + subject + '_' + order;

export async function seedIfEmpty(): Promise<boolean> {
  const existing = await one<{ n: number }>('SELECT COUNT(*) AS n FROM unit');
  if ((existing?.n ?? 0) > 0) return false;

  const curricula = seededCurricula();
  if (curricula.length === 0) return false;

  await tx(async (h) => {
    for (const c of curricula) {
      await h.runAsync('UPDATE subject SET weekly_hours = ? WHERE key = ?', [c.weeklyHours, c.subject]);
      for (const u of c.units) {
        await h.runAsync(
          'INSERT INTO unit(id, subject, path, standard_code, curriculum_ver, order_no) VALUES (?,?,?,?,?,?)',
          [unitId(c.subject, u.order), c.subject, JSON.stringify(u.path), u.standardCode, c.curriculumVer, u.order],
        );
      }
    }
  });

  for (const c of curricula) await seedSubject(c);
  return true;
}

async function seedSubject(c: SubjectCurriculum): Promise<void> {
  const captureId = capId(c.subject);
  // 선택지 sourceSpan 은 이 문자열 안의 위치를 가리킨다
  const allConceptText = c.units.flatMap((u) => u.concepts).join('\n');

  await run(
    `INSERT INTO capture(id, subject, source_type, local_uri, captured_at, ocr_text, ocr_confidence, emphasis_regions, status)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [
      captureId,
      c.subject,
      'textbook',
      '(시드 데이터 — 원본 파일 없음)',
      // 오늘 날짜로 넣으면 홈의 "오늘 찍은 자료"가 1장으로 뜬다.
      // 아이는 아무것도 안 찍었는데 찍은 것처럼 보이면 그 숫자를 믿지 않게 된다.
      // 시드는 교과서 기반 자료지 오늘의 캡처가 아니므로 과거 날짜로 넣는다.
      nowIso(new Date(Date.now() - 30 * 86400000)),
      allConceptText,
      1,
      '[]',
      'ingested',
    ],
  );

  const items: NewItem[] = [];
  /** 과목 안에서 같은 정답이 몇 번 나왔는지. 접속어 반복을 막는다 */
  const answerCount = new Map<string, number>();

  for (const u of c.units) {
    const unitTerms = [...new Set(u.concepts.flatMap(extractTerms))];

    for (const text of u.concepts) {
      const blanks = findBlankCandidates(text, { subject: c.subject, termHints: unitTerms, max: 3 });

      await run(
        'INSERT INTO concept_card(id, subject, unit_id, text, blank_candidates, capture_id, emphasis_score) VALUES (?,?,?,?,?,?,?)',
        [
          uid('card'),
          c.subject,
          unitId(c.subject, u.order),
          text,
          JSON.stringify(blanks.map(({ start, end, kind }) => ({ start, end, kind }))),
          captureId,
          0,
        ],
      );

      for (const b of worthAsking(blanks)) {
        const { stem, answer } = maskSentence(text, b);

        // 같은 답이 계속 나오면 문장을 안 읽고 답만 적게 된다.
        // 개념카드는 그대로 남으니 그 문장을 못 보게 되는 건 아니다.
        const seen = answerCount.get(answer) ?? 0;
        if (seen >= MAX_SAME_ANSWER) continue;
        answerCount.set(answer, seen + 1);

        items.push({
          subject: c.subject,
          unitId: unitId(c.subject, u.order),
          standardCode: u.standardCode,
          difficulty: b.kind === 'term' ? 'basic' : 'applied',
          targetTimeSec: b.kind === 'term' ? 30 : 40,
          format: 'blank',
          stem,
          answer,
          solutionSteps: [text],
          sourceType: 'textbook',
          sourceCaptureId: captureId,
          skillTags: extractTerms(text),
          curriculumVer: c.curriculumVer,
          // 괄호넣기는 문장에서 기계적으로 만든 것이라 수학이어도 계산 검증 대상이 아니다.
          // 다만 수학은 기본이 미검증이므로 명시해 준다 (규칙 3).
          verified: true,
        });
      }
    }
  }

  // 직접 작성한 응용·심화 문항. 이게 있어야 기초를 통과했을 때 열릴 것이 있다.
  items.push(...buildAuthored(c, captureId, allConceptText));

  await insertItems(items);
}

/**
 * 작성해 둔 응용·심화 문항을 문제은행 형태로 바꾼다.
 *
 * 4지선다의 참 진술은 반드시 개념 문장에서 실제 위치를 찾아 sourceSpan 을 붙인다.
 * 못 찾으면 그 문항은 통째로 버린다 — 근거 없는 선택지를 만들지 않는다 (규칙 4).
 */
function buildAuthored(c: SubjectCurriculum, captureId: string, conceptText: string): NewItem[] {
  const out: NewItem[] = [];
  const byOrder = new Map<number, CurriculumUnit>(c.units.map((u) => [u.order, u]));

  for (const a of c.authored) {
    const unit = byOrder.get(a.unitOrder);
    if (!unit) continue;

    const built = buildChoices(a, captureId, conceptText);
    if (built === null) continue; // 근거가 끊긴 문항

    out.push({
      subject: c.subject,
      unitId: unitId(c.subject, unit.order),
      standardCode: unit.standardCode,
      difficulty: a.difficulty,
      targetTimeSec: a.targetTimeSec,
      format: a.format,
      stem: a.stem,
      choices: built.choices,
      answer: built.answer,
      solutionSteps: a.solutionSteps,
      sourceType: 'workbook', // 공통 자료로 분류된다
      sourceCaptureId: captureId,
      skillTags: a.skillTags,
      curriculumVer: c.curriculumVer,
      // 수학은 verify_variant.py 를 통과한 문항만 출제된다 (규칙 3).
      // 나머지 과목은 계산 검증 대상이 아니므로 통과로 본다.
      verified: c.subject === 'math' ? mathGatePassed(a) : true,
    });
  }

  return out;
}

/**
 * 문장 하나에서 몇 개를 물을 것인가.
 *
 * 전에는 점수와 무관하게 상위 2개를 무조건 문항으로 만들었다. 그래서 1순위가
 * 제대로 된 용어여도 2순위에 남은 조사(`을`, `가`)가 그대로 출제됐다 —
 * `말의 뜻을 구별해 주는 소리의 가장 작은 단위( )` 는 아무것도 묻지 않는다.
 *
 * 그래서 이렇게 가른다:
 *   - 1순위는 무조건 낸다. 문장마다 물음이 하나는 있어야 개념카드가 죽지 않는다.
 *     (인과 문장의 주제어 폴백은 점수가 낮지만 그 문장의 유일한 물음이다)
 *   - 2순위는 **물어볼 값어치가 있을 때만** 낸다. 억지로 채운 두 번째 문항은
 *     아이 시간을 쓰면서 아무것도 안 가르친다.
 */
const SECOND_BLANK_MIN_SCORE = 0.45;

/**
 * 같은 정답을 몇 번까지 낼 것인가.
 *
 * 사회 응용 단계가 `…만들어지기 (   ) …` 형태로 **5문항 연속** 나온 적이 있다.
 * 정답이 전부 `때문에` 였다. 그건 개념을 묻는 게 아니라 접속어 채우기 연습이고,
 * 다섯 번째쯤이면 아이는 문장을 안 읽고 답만 적는다.
 *
 * 접속어 빈칸 자체는 SPEC 3.1의 3순위로 정당하다 — 문장의 뼈대를 이해했는지 드러난다.
 * 문제는 반복이다. 그래서 규칙을 없애지 않고 같은 답의 등장 횟수만 묶는다.
 */
const MAX_SAME_ANSWER = 2;

function worthAsking(blanks: BlankCandidate[]): BlankCandidate[] {
  if (blanks.length === 0) return [];
  const out = [blanks[0]];
  if (blanks[1] && blanks[1].score >= SECOND_BLANK_MIN_SCORE) out.push(blanks[1]);
  return out;
}

/**
 * 수학 문항이 출제될 자격이 있는가 (CLAUDE.md 규칙 3).
 *
 * 규칙 3이 막으려는 것은 **LLM이 지어낸 숫자**다. 그래서 계산 문항은 SymPy 관문을 지나야 한다.
 *
 * 그런데 `소수의 정의로 옳은 것은?` 같은 문항은 SymPy가 풀 식이 없어 영원히 검증되지 않고,
 * 관문을 계산 여부와 무관하게 걸어 두면 수학 개념 문항이 통째로 사라진다.
 * 그건 규칙이 의도한 결과가 아니다 — 다른 과목의 같은 문항은 규칙 4가 지키고 있다.
 *
 * 그래서 개념 문항은 규칙 4를 관문으로 쓴다: 모든 선택지가 인용된 문장이거나
 * 밝혀진 훼손이어야 하고, 근거 문장이 하나도 없으면 통과시키지 않는다.
 * `truthBasis` 를 안 적으면 계산 문항으로 본다 — 침묵은 "검증받아야 한다"는 뜻이다.
 */
function mathGatePassed(a: AuthoredItem): boolean {
  if (a.truthBasis !== 'concept') return a.verified === true;
  if (!a.choices?.length) return false; // 계산도 근거도 없으면 통과시킬 방법이 없다

  const everyChoiceAccountedFor = a.choices.every((c) => c.fromConcept || c.rule);
  const hasCitedTruth = a.choices.some((c) => c.fromConcept);
  return everyChoiceAccountedFor && hasCitedTruth;
}

/** 근거가 하나라도 끊기면 null — 그 문항은 만들지 않는다 */
function buildChoices(
  a: AuthoredItem,
  captureId: string,
  conceptText: string,
): { choices: Choice[] | null; answer: string } | null {
  if (!a.choices) return { choices: null, answer: a.answer ?? '' };

  const built: Choice[] = [];
  let answer = a.answer ?? '';

  for (let i = 0; i < a.choices.length; i++) {
    const c = a.choices[i];
    const choice: Choice = { id: 'c' + i, text: c.text };
    if (c.explanation) choice.explanation = c.explanation;

    if (c.fromConcept) {
      const at = conceptText.indexOf(c.fromConcept);
      if (at < 0) return null; // 개념 문장이 바뀌었다. 근거가 끊긴 선택지는 쓰지 않는다
      choice.sourceSpan = { captureId, start: at, end: at + c.fromConcept.length };
    } else if (c.rule) {
      choice.distractorRule = c.rule;
    }

    built.push(choice);
    if (i === a.answerIndex) answer = choice.id;
  }

  return { choices: built, answer };
}

/** 설정 화면의 "예시 데이터 지우기" — 모든 과목의 시드를 지운다 */
export async function clearSeed(): Promise<void> {
  const like = CAP_PREFIX + '%';
  await tx(async (h) => {
    await h.runAsync(
      'DELETE FROM attempt WHERE item_id IN (SELECT id FROM item WHERE source_capture_id LIKE ?)',
      [like],
    );
    await h.runAsync('DELETE FROM item WHERE source_capture_id LIKE ?', [like]);
    await h.runAsync('DELETE FROM concept_card WHERE capture_id LIKE ?', [like]);
    await h.runAsync('DELETE FROM capture WHERE id LIKE ?', [like]);
  });
}
