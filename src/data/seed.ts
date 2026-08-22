/**
 * 첫 실행 시드 — 과학 단원 + 예시 개념 문장.
 *
 * 목적은 두 가지다.
 *   1) 유인물을 아직 한 장도 안 찍었을 때 앱이 빈 화면으로 시작하지 않게 한다.
 *   2) 괄호넣기 파이프라인이 실제로 도는지 첫날 바로 확인할 수 있게 한다.
 *
 * ⚠ 여기 있는 문장은 우리가 직접 쓴 예시다. 교과서 원문이 아니다 (CLAUDE.md 규칙 2).
 * ⚠ standard_code 는 자리표시자다. NCIC에서 실제 코드를 받아 교체할 것.
 *    교체 전까지 숙달도·출제확률은 단원 단위로만 의미가 있다.
 */
import type { Choice, SubjectKey } from '../types';
import { one, run, tx, uid } from '../db/client';
import { findBlankCandidates, maskSentence } from '../engine/blanks';
import { insertItems, type NewItem } from '../db/repo';
import { extractTerms } from '../ingest/text';
import { nowIso } from '../engine/spacedRepetition';
import { SCIENCE_APPLIED_ADVANCED } from './commonBank.science';

interface SeedUnit {
  path: string[];
  standardCode: string;
  order: number;
  /** 예시 개념 문장. 실제 유인물이 들어오면 이보다 훨씬 촘촘해진다 */
  concepts: string[];
}

/** 2022 개정 중학교 1학년 과학. 단원명은 출판사에 따라 다를 수 있어 설정에서 고칠 수 있게 둔다. */
const SCIENCE_UNITS: SeedUnit[] = [
  {
    path: ['I. 지권의 변화', '1. 지구계와 지권의 층상 구조'],
    standardCode: '9과-지권-01',
    order: 1,
    concepts: [
      '지구계는 지권, 수권, 기권, 생물권, 외권의 다섯 권역으로 이루어져 있다.',
      '지권은 지각, 맨틀, 외핵, 내핵의 네 층으로 구분되며 맨틀이 전체 부피의 약 80퍼센트를 차지한다.',
      '외핵은 액체 상태이고 내핵은 고체 상태이다.',
    ],
  },
  {
    path: ['I. 지권의 변화', '2. 암석과 광물'],
    standardCode: '9과-지권-02',
    order: 2,
    concepts: [
      '마그마가 식어서 굳어진 암석을 화성암이라고 한다.',
      '화성암은 마그마가 식는 속도에 따라 결정의 크기가 달라지며, 천천히 식으면 결정이 크게 자란다.',
      '퇴적물이 굳어져 만들어진 암석을 퇴적암이라고 하며, 층리와 화석이 나타나는 것이 특징이다.',
      '높은 열과 압력을 받아 성질이 변한 암석을 변성암이라고 한다.',
    ],
  },
  {
    path: ['I. 지권의 변화', '3. 풍화와 토양'],
    standardCode: '9과-지권-03',
    order: 3,
    concepts: [
      '암석이 잘게 부서지거나 성분이 변하는 현상을 풍화라고 한다.',
      '기온이 낮은 지역에서는 물이 얼면서 부피가 커지기 때문에 암석이 부서지는 물리적 풍화가 활발하다.',
    ],
  },
  {
    path: ['II. 여러 가지 힘', '1. 중력과 탄성력'],
    standardCode: '9과-힘-01',
    order: 4,
    concepts: [
      '지구가 물체를 끌어당기는 힘을 중력이라고 하며, 그 크기는 물체의 질량에 비례한다.',
      '질량은 장소가 달라져도 변하지 않지만 무게는 중력의 크기에 따라 달라진다.',
      '달에서의 중력은 지구의 약 6분의 1이므로 같은 물체의 무게도 6분의 1이 된다.',
      '변형된 물체가 원래 모양으로 돌아가려는 힘을 탄성력이라고 한다.',
    ],
  },
  {
    path: ['II. 여러 가지 힘', '2. 마찰력과 부력'],
    standardCode: '9과-힘-02',
    order: 5,
    concepts: [
      '두 물체가 닿은 면에서 운동을 방해하는 힘을 마찰력이라고 한다.',
      '마찰력의 크기는 접촉면이 거칠수록 커지고 물체를 누르는 힘이 클수록 커진다.',
      '액체나 기체가 물체를 밀어 올리는 힘을 부력이라고 하며, 물체가 밀어낸 액체의 무게와 같다.',
    ],
  },
  {
    path: ['III. 기체의 성질', '1. 입자의 운동'],
    standardCode: '9과-기체-01',
    order: 6,
    concepts: [
      '기체 입자는 스스로 끊임없이 모든 방향으로 움직이며, 이를 확산이라고 한다.',
      '온도가 높아지면 입자의 운동이 활발해지기 때문에 확산이 빠르게 일어난다.',
    ],
  },
  {
    path: ['III. 기체의 성질', '2. 압력과 부피'],
    standardCode: '9과-기체-02',
    order: 7,
    concepts: [
      '온도가 일정할 때 기체의 부피는 압력에 반비례하며, 이를 보일 법칙이라고 한다.',
      '압력이 일정할 때 기체의 부피는 온도가 높아질수록 커지며, 이를 샤를 법칙이라고 한다.',
    ],
  },
];

const SUBJECT_HOURS: Partial<Record<SubjectKey, number>> = {
  korean: 4,
  math: 4,
  english: 4,
  social: 3,
  science: 3,
};

export async function seedIfEmpty(): Promise<boolean> {
  const existing = await one<{ n: number }>('SELECT COUNT(*) AS n FROM unit');
  if ((existing?.n ?? 0) > 0) return false;

  await tx(async (h) => {
    for (const [key, hours] of Object.entries(SUBJECT_HOURS)) {
      await h.runAsync('UPDATE subject SET weekly_hours = ? WHERE key = ?', [hours ?? 0, key]);
    }
    for (const u of SCIENCE_UNITS) {
      await h.runAsync(
        'INSERT INTO unit(id, subject, path, standard_code, curriculum_ver, order_no) VALUES (?,?,?,?,?,?)',
        [unitId(u), 'science', JSON.stringify(u.path), u.standardCode, '2022개정', u.order],
      );
    }
  });

  await seedConceptsAndItems();
  return true;
}

const unitId = (u: SeedUnit) => 'unit_science_' + u.order;

async function seedConceptsAndItems() {
  // 시드 문장도 캡처 1건으로 묶는다. 나중에 "시드 지우기"가 한 줄로 끝난다.
  const captureId = 'cap_seed_science';
  // 선택지 sourceSpan 은 이 문자열 안의 위치를 가리킨다
  const allConceptText = SCIENCE_UNITS.flatMap((u) => u.concepts).join('\n');
  await run(
    `INSERT INTO capture(id, subject, source_type, local_uri, captured_at, ocr_text, ocr_confidence, emphasis_regions, status)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [
      captureId,
      'science',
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

  for (const u of SCIENCE_UNITS) {
    const unitTerms = [...new Set(u.concepts.flatMap(extractTerms))];

    for (const text of u.concepts) {
      const blanks = findBlankCandidates(text, { subject: 'science', termHints: unitTerms, max: 3 });

      await run(
        'INSERT INTO concept_card(id, subject, unit_id, text, blank_candidates, capture_id, emphasis_score) VALUES (?,?,?,?,?,?,?)',
        [
          uid('card'),
          'science',
          unitId(u),
          text,
          JSON.stringify(blanks.map(({ start, end, kind }) => ({ start, end, kind }))),
          captureId,
          0,
        ],
      );

      for (const b of blanks.slice(0, 2)) {
        const { stem, answer } = maskSentence(text, b);
        items.push({
          subject: 'science',
          unitId: unitId(u),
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
        });
      }
    }
  }

  // 직접 작성한 응용·심화 문항. 이게 있어야 기초를 통과했을 때 열릴 것이 있다.
  items.push(...buildAuthored(captureId, allConceptText));

  await insertItems(items);
}

/**
 * 작성해 둔 응용·심화 문항을 문제은행 형태로 바꾼다.
 *
 * 4지선다의 참 진술은 반드시 개념 문장에서 실제 위치를 찾아 sourceSpan 을 붙인다.
 * 못 찾으면 그 문항은 통째로 버린다 — 근거 없는 선택지를 만들지 않는다 (규칙 4).
 */
function buildAuthored(captureId: string, conceptText: string): NewItem[] {
  const out: NewItem[] = [];

  for (const a of SCIENCE_APPLIED_ADVANCED) {
    const unit = SCIENCE_UNITS.find((u) => u.order === a.unitOrder);
    if (!unit) continue;

    let choices: Choice[] | null = null;
    let answer = a.answer ?? '';

    if (a.choices) {
      const built: Choice[] = [];
      let dropped = false;

      a.choices.forEach((c, i) => {
        const isAnswer = i === a.answerIndex;
        const choice: Choice = { id: 'c' + i, text: c.text };

        if (c.fromConcept) {
          const at = conceptText.indexOf(c.fromConcept);
          if (at < 0) {
            dropped = true; // 개념 문장이 바뀌었다. 근거가 끊긴 선택지는 쓰지 않는다
            return;
          }
          choice.sourceSpan = { captureId, start: at, end: at + c.fromConcept.length };
        } else if (c.rule) {
          choice.distractorRule = c.rule;
        }
        built.push(choice);
        if (isAnswer) answer = choice.id;
      });

      if (dropped || built.length !== a.choices.length) continue;
      choices = built;
    }

    out.push({
      subject: 'science',
      unitId: unitId(unit),
      standardCode: unit.standardCode,
      difficulty: a.difficulty,
      targetTimeSec: a.targetTimeSec,
      format: a.format,
      stem: a.stem,
      choices,
      answer,
      solutionSteps: a.solutionSteps,
      sourceType: 'workbook', // 공통 자료로 분류된다
      sourceCaptureId: captureId,
      skillTags: a.skillTags,
    });
  }

  return out;
}

/** 설정 화면의 "예시 데이터 지우기" */
export async function clearSeed(): Promise<void> {
  await tx(async (h) => {
    await h.runAsync("DELETE FROM attempt WHERE item_id IN (SELECT id FROM item WHERE source_capture_id = 'cap_seed_science')");
    await h.runAsync("DELETE FROM item WHERE source_capture_id = 'cap_seed_science'");
    await h.runAsync("DELETE FROM concept_card WHERE capture_id = 'cap_seed_science'");
    await h.runAsync("DELETE FROM capture WHERE id = 'cap_seed_science'");
  });
}
