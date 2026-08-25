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
import { getSetting, one, run, setSetting, tx, uid } from '../db/client';
import { findBlankCandidates, maskSentence, worthAsking } from '../engine/blanks';
import { insertItems, type NewItem } from '../db/repo';
import { extractTerms } from '../ingest/text';
import { nowIso } from '../engine/spacedRepetition';
import { seededCurricula, type AuthoredItem, type CurriculumUnit, type SubjectCurriculum } from './curriculum';
// 빌드 산출물. 손으로 고치지 않는다 — `npm run build:math` 가 덮어쓴다.
import verifiedMathJson from './curriculum/math.verified.json';

/**
 * `math.verified.json` 의 형태.
 *
 * 타입을 여기 적는 이유: 템플릿을 아직 안 썼을 때 items 가 빈 배열이라
 * TypeScript 가 원소 타입을 `never` 로 좁혀 버린다. 그러면 템플릿이 생기는 순간
 * 컴파일이 깨지는 게 아니라, 빈 동안 내내 이 코드가 죽은 것처럼 보인다.
 */
interface VerifiedMathItem {
  templateId: string;
  unitOrder: number;
  difficulty: 'basic' | 'applied' | 'advanced';
  stem: string;
  answer: string;
  solutionSteps: string[];
}

const VERIFIED_MATH = verifiedMathJson as { items: VerifiedMathItem[] };

/** 과목별 시드 캡처 id. "예시 데이터 지우기"가 이 접두사 하나로 끝난다. */
const capId = (subject: SubjectKey) => 'cap_seed_' + subject;
const CAP_PREFIX = 'cap_seed_';

const unitId = (subject: SubjectKey, order: number) => 'unit_' + subject + '_' + order;

/**
 * 교육과정 개정 번호. **내용을 바꿨으면 올린다.**
 *
 * 이게 없어서 실제로 이런 일이 있었다: 수학 기초를 계산 문항으로 바꿔 배포했는데
 * 이미 앱을 쓰던 기기에서는 옛 괄호넣기가 그대로 나왔다. `seedIfEmpty` 가
 * `unit` 에 행이 있으면 곧장 나가 버렸기 때문이다. 설정의 "예시 데이터 지우기" 도
 * `unit` 은 안 지워서 재시드가 영영 걸리지 않았다 — 브라우저 저장소를 통째로
 * 비우는 것 말고는 방법이 없었다.
 *
 * 교육과정을 고쳐도 아이에게 닿지 않으면 고친 의미가 없다.
 */
const CURRICULUM_REVISION = '2026-08-26.semester2';

export async function seedIfEmpty(): Promise<boolean> {
  const curricula = seededCurricula();
  if (curricula.length === 0) return false;

  const existing = await one<{ n: number }>('SELECT COUNT(*) AS n FROM unit');
  const seeded = (existing?.n ?? 0) > 0;
  const revision = await getSetting('curriculum_revision', '');

  if (seeded && revision === CURRICULUM_REVISION) return false;

  // 개정본이 들어왔다. 시드 자료만 걷어내고 다시 심는다 —
  // 아이가 직접 찍은 캡처와 그 문항, 푼 기록은 그대로 둔다.
  if (seeded) await clearSeed();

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

  // 다 심은 뒤에 표시한다. 중간에 죽으면 다음 실행이 다시 시도한다.
  await setSetting('curriculum_revision', CURRICULUM_REVISION);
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

  // 수학 기초는 계산 문항이 대신한다 (아래 buildVerifiedMath).
  // `항` 을 빈칸으로 뚫는 건 수학을 배우는 방식이 아니다 — 그 말을 외우고도
  // 식은 하나도 못 푼다. 개념카드는 그대로 만들되(공식이 붙는다) 괄호넣기는 만들지 않는다.
  const blanksAreItems = c.subject !== 'math';

  for (const u of c.units) {
    const unitTerms = [...new Set(u.concepts.flatMap(extractTerms))];

    for (const [i, text] of u.concepts.entries()) {
      const blanks = findBlankCandidates(text, { subject: c.subject, termHints: unitTerms, max: 3 });

      // 수학에서 정의는 말이 아니라 식이다. 개념카드에 식을 같이 싣는다.
      const formula = u.formulas?.[i]?.trim();
      const cardText = formula ? text + '\n' + formula : text;

      await run(
        'INSERT INTO concept_card(id, subject, unit_id, text, blank_candidates, capture_id, emphasis_score) VALUES (?,?,?,?,?,?,?)',
        [
          uid('card'),
          c.subject,
          unitId(c.subject, u.order),
          cardText,
          JSON.stringify(blanks.map(({ start, end, kind }) => ({ start, end, kind }))),
          captureId,
          0,
        ],
      );

      for (const b of blanksAreItems ? worthAsking(blanks) : []) {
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

  // 수학 계산 문항 — SymPy 가 직접 풀어 답과 풀이 단계를 만든 것만 들어온다 (규칙 3).
  items.push(...buildVerifiedMath(c, captureId));

  // 직접 작성한 응용·심화 문항. 이게 있어야 기초를 통과했을 때 열릴 것이 있다.
  items.push(...buildAuthored(c, captureId, allConceptText));

  await insertItems(items);
}

/**
 * SymPy 검증을 통과한 수학 계산 문항을 적재한다 (SPEC 4 · 규칙 3).
 *
 * `math.verified.json` 은 `npm run build:math` 가 만든다. 사람이 숫자를 적지 않고,
 * SymPy 가 값을 뽑아 **직접 풀어서** 답과 풀이 단계를 만든 것이다.
 * 그래서 여기 들어오는 것은 이미 검증을 통과한 것뿐이다 — `verified: true` 로 넣는다.
 *
 * 파일이 비어 있으면(템플릿을 아직 안 썼으면) 아무것도 넣지 않는다.
 */
function buildVerifiedMath(c: SubjectCurriculum, captureId: string): NewItem[] {
  if (c.subject !== 'math') return [];

  const byOrder = new Map<number, CurriculumUnit>(c.units.map((u) => [u.order, u]));
  const out: NewItem[] = [];

  for (const v of VERIFIED_MATH.items) {
    const unit = byOrder.get(v.unitOrder);
    if (!unit) continue;

    out.push({
      subject: 'math',
      unitId: unitId('math', unit.order),
      standardCode: unit.standardCode,
      difficulty: v.difficulty,
      targetTimeSec: v.difficulty === 'basic' ? 60 : v.difficulty === 'applied' ? 90 : 120,
      format: 'short',
      stem: v.stem,
      answer: v.answer,
      // 답만 주면 아이는 왜 그렇게 되는지 모른다. 이항·정리·나누기가 여기 들어 있다.
      solutionSteps: v.solutionSteps,
      sourceType: 'workbook',
      sourceCaptureId: captureId,
      skillTags: [v.templateId],
      curriculumVer: c.curriculumVer,
      verified: true, // SymPy 를 통과한 것만 이 파일에 들어온다
    });
  }

  return out;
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

    // 단원도 지운다. 안 지우면 다음 시드가 같은 id 로 INSERT 하다 깨지고,
    // 무엇보다 `unit` 이 남아 있는 한 seedIfEmpty 가 "이미 심었다"고 판단해
    // 교육과정 개정이 영영 안 걸린다.
    // 아이가 직접 찍은 자료의 문항은 unit_id 가 NULL 이라 영향받지 않는다.
    await h.runAsync("UPDATE item SET unit_id = NULL WHERE unit_id LIKE 'unit_%'");
    await h.runAsync("UPDATE concept_card SET unit_id = NULL WHERE unit_id LIKE 'unit_%'");
    await h.runAsync("DELETE FROM unit WHERE id LIKE 'unit_%'");
  });

  // 개정 표시도 지운다. 다음 실행에서 반드시 다시 심는다.
  await setSetting('curriculum_revision', '');
}
