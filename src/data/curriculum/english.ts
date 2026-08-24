/**
 * 교육과정 — 영어 (중1)
 *
 * 담당: 영어 담당 선생님 (교무부). 이 파일의 소유자는 한 명이다.
 *
 * ⚠ 여기 있는 문장과 문항은 **직접 작성한 것**이다. 교과서 지문이나 기출을 복제하지 않았다.
 *   be동사·일반동사·시제·조동사·비교급 같은 문법 규칙은 저작물이 아니라 사실이고,
 *   설명 문장·예문·발문·선택지는 전부 새로 썼다 (CLAUDE.md 규칙 2).
 *
 * ⚠ 개념 문장은 **한국어**로 쓴다. 개념카드는 아이가 읽고 이해하는 것이고
 *   괄호넣기 채점도 한국어 기준이다. 영어 예문은 한국어 문장 안에 인용해 넣는다.
 *
 * ⚠ 어휘 암기는 개념카드로 만들지 않는다. 단어는 문장 단위 간격반복과 맞지 않고,
 *   내신 배점은 문법·독해가 크다.
 *
 * ⚠ 내신 영어는 결국 **배운 본문에서 나온다.** 여기 있는 공통 문항은 문법 규칙에만
 *   집중한다. 본문 기반 문항은 아이가 유인물을 찍어 올린 뒤 "내 자료" 단계에서 만들어진다.
 *
 * ⚠ standard_code 는 자리표시자다. NCIC에서 실제 코드를 받아 교체할 것.
 */
import type { AuthoredItem, CurriculumUnit, SubjectCurriculum } from './types';

/* ─────────────────── 단원과 개념 ─────────────────── */

const UNITS: CurriculumUnit[] = [
  {
    path: ['I. 문장의 기본', '1. be동사'],
    standardCode: '9영-문법-01',
    order: 1,
    concepts: [
      'am, are, is 처럼 주어의 상태나 신분을 설명하는 동사를 be동사라고 한다.',
      'be동사의 현재형은 주어가 I일 때 am, you이거나 복수일 때 are, 3인칭 단수일 때 is 로 정해진다.',
      'be동사가 있는 문장의 부정문은 be동사 뒤에 not 을 붙여 만든다.',
      'be동사가 있는 문장의 의문문은 be동사를 주어 앞으로 보내 만든다.',
    ],
  },
  {
    path: ['I. 문장의 기본', '2. 일반동사'],
    standardCode: '9영-문법-02',
    order: 2,
    concepts: [
      '주어의 동작이나 상태를 나타내며 be동사가 아닌 동사를 일반동사라고 한다.',
      '주어가 3인칭 단수이고 현재시제일 때 일반동사에는 -s 또는 -es 를 붙인다.',
      '일반동사가 있는 문장의 부정문은 동사 앞에 do not 또는 does not 을 쓰고 일반동사는 원형으로 되돌린다.',
      '일반동사가 있는 문장의 의문문은 문장 앞에 Do 또는 Does 를 두고 일반동사는 원형을 쓴다.',
    ],
  },
  {
    path: ['II. 시제', '1. 과거 · 미래 · 진행'],
    standardCode: '9영-문법-03',
    order: 3,
    concepts: [
      '이미 끝난 일을 나타내는 시제를 과거시제라고 한다.',
      '과거시제를 나타내는 규칙 변화 동사는 동사원형 뒤에 -ed 를 붙여 만든다.',
      'go 의 과거형이 went 인 것처럼 -ed 규칙을 따르지 않는 동사를 불규칙동사라고 한다.',
      '앞으로 일어날 일을 나타내는 시제를 미래시제라고 하며, will 뒤에 동사원형을 써서 만든다.',
      '지금 진행 중인 일을 be동사 뒤에 동사의 -ing 형을 붙여 나타내는 것을 현재진행형이라고 한다.',
    ],
  },
  {
    path: ['III. 조동사', '1. can · may · must'],
    standardCode: '9영-문법-04',
    order: 4,
    concepts: [
      'can, may, must 처럼 동사에 능력이나 허가, 의무의 뜻을 더해 주는 말을 조동사라고 한다.',
      '조동사 뒤에는 주어가 무엇이든 항상 동사원형을 쓴다.',
      '의무를 나타내는 조동사 must 는 have to 로 바꾸어 쓸 수 있다.',
      '조동사 must 의 부정인 must not 은 금지를 뜻하지만, do not have to 는 그럴 필요가 없다는 뜻이다.',
    ],
  },
  {
    path: ['IV. 비교 표현', '1. 비교급과 최상급'],
    standardCode: '9영-문법-05',
    order: 5,
    concepts: [
      '두 대상을 견주어 정도가 더함을 나타내는 형용사나 부사의 형태를 비교급이라고 한다.',
      '셋 이상 가운데 정도가 가장 높음을 나타내는 형태를 최상급이라고 한다.',
      '음절이 짧은 형용사는 뒤에 -er 을 붙여 비교급을 만들고 -est 를 붙여 최상급을 만든다.',
      '음절이 긴 형용사는 앞에 more 를 놓아 비교급을 만들고 most 를 놓아 최상급을 만든다.',
      '비교급으로 두 대상을 견줄 때는 비교급 뒤에 than 을 쓰고, 최상급 앞에는 보통 the 를 쓴다.',
    ],
  },
  {
    path: ['V. 부정사와 동명사', '1. to부정사와 동명사'],
    standardCode: '9영-문법-06',
    order: 6,
    concepts: [
      '동사원형 앞에 to 를 붙여 명사나 형용사, 부사처럼 쓰는 형태를 to부정사라고 한다.',
      '동사원형에 -ing 를 붙여 명사처럼 쓰는 형태를 동명사라고 한다.',
      '주어 자리에 온 to부정사와 동명사는 단수로 취급하여 뒤에 단수 동사를 쓴다.',
      'want 와 decide 는 뒤에 to부정사를 목적어로 쓰고, enjoy 와 finish 는 동명사를 목적어로 쓴다.',
    ],
  },
  {
    path: ['VI. 독해 전략', '1. 글의 흐름 읽기'],
    standardCode: '9영-독해-01',
    order: 7,
    concepts: [
      '글에서 되풀이되는 낱말과 제목이 함께 가리키는 것을 글의 주제라고 한다.',
      '앞뒤 문장이 주는 단서로 모르는 낱말의 뜻을 짐작하는 것을 문맥추론이라고 한다.',
      '앞의 내용과 반대되는 내용이 이어짐을 알려 주는 however 나 but 같은 말을 역접 신호어라고 한다.',
      '앞 문장을 뒷받침하는 예가 이어짐을 알려 주는 for example 이나 such as 같은 말을 예시 신호어라고 한다.',
    ],
  },
];

/* ─────────────────── 응용·심화 문항 ─────────────────── */

const AUTHORED: AuthoredItem[] = [
  /* ── I-1. be동사 ── */
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"Two cats ( ) on the sofa." 의 빈칸에 알맞은 be동사와 그 근거로 옳은 것은?',
    choices: [
      {
        text: 'are — 주어 Two cats 가 복수이므로 are 를 쓴다.',
        fromConcept: 'be동사의 현재형은 주어가 I일 때 am, you이거나 복수일 때 are, 3인칭 단수일 때 is 로 정해진다.',
      },
      { text: 'is — 주어가 복수일 때는 is 를 쓴다.', rule: 'concept_confusion' },
      { text: 'am — 주어가 무엇이든 am 을 쓸 수 있다.', rule: 'scope_error' },
      { text: 'are not — be동사 자리에는 항상 not 이 함께 들어간다.', rule: 'scope_error' },
    ],
    answerIndex: 0,
    solutionSteps: [
      'is 는 3인칭 단수 주어 뒤에 쓴다. Two cats 는 복수라서 is 가 될 수 없다.',
      'am 은 주어가 I 일 때만 쓴다.',
      'not 은 부정문일 때만 붙인다 — 이 문장에는 부정의 뜻이 없다.',
    ],
    targetTimeSec: 50,
    skillTags: ['be동사', '수일치'],
  },
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'short',
    stem: '"She is happy." 를 부정문으로 바꿀 때 be동사 뒤에 붙이는 말을 영어 한 단어로 쓰시오.',
    answer: 'not',
    solutionSteps: [
      'be동사 문장의 부정문은 be동사 뒤에 not 을 붙인다.',
      'do not 을 쓰는 것은 일반동사 문장이다. 여기서 does not happy 라고 쓰면 안 된다.',
    ],
    targetTimeSec: 30,
    skillTags: ['be동사', '부정문'],
  },

  /* ── I-2. 일반동사 ── */
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '일반동사가 쓰인 문장에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '주어가 3인칭 단수이고 현재시제이면 동사에 -s 나 -es 를 붙인다.',
        fromConcept: '주어가 3인칭 단수이고 현재시제일 때 일반동사에는 -s 또는 -es 를 붙인다.',
      },
      {
        text: '부정문에서는 do not 이나 does not 을 쓰고 일반동사는 원형으로 되돌린다.',
        fromConcept: '일반동사가 있는 문장의 부정문은 동사 앞에 do not 또는 does not 을 쓰고 일반동사는 원형으로 되돌린다.',
      },
      {
        text: '의문문에서는 문장 앞에 Do 나 Does 를 두고 일반동사는 원형을 쓴다.',
        fromConcept: '일반동사가 있는 문장의 의문문은 문장 앞에 Do 또는 Does 를 두고 일반동사는 원형을 쓴다.',
      },
      { text: '부정문에서도 3인칭 단수의 -s 는 남겨 두어야 하므로 does not likes 가 옳다.', rule: 'concept_confusion' },
    ],
    answerIndex: 3,
    solutionSteps: [
      'does 가 이미 3인칭 단수 현재를 나타내고 있다.',
      '그래서 뒤의 일반동사는 원형 like 로 되돌아간다.',
      'likes 를 그대로 두면 같은 정보를 두 번 표시하게 된다.',
    ],
    targetTimeSec: 60,
    skillTags: ['일반동사', '부정문', '의문문'],
  },
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'short',
    stem: '"Tom ( play ) the piano every day." 괄호 안의 동사를 알맞은 현재형으로 고쳐 쓰시오.',
    answer: 'plays',
    solutionSteps: [
      'Tom 은 3인칭 단수이고 every day 가 있으니 현재시제다.',
      '따라서 일반동사에 -s 를 붙여 plays 가 된다.',
      'play 그대로 두면 3인칭 단수 표시가 빠진다.',
    ],
    targetTimeSec: 40,
    skillTags: ['일반동사', '3인칭 단수'],
  },
  {
    unitOrder: 2,
    difficulty: 'advanced',
    format: 'step',
    stem: '"He does not goes to school by bus." 에서 틀린 곳을 찾아 바르게 고치고, 왜 그렇게 고쳐야 하는지 서술하시오.',
    answer: 'goes 를 go 로 고친다. does 가 이미 3인칭 단수 현재를 나타내므로 뒤의 일반동사는 원형을 쓴다.',
    solutionSteps: [
      '일반동사의 부정문은 do not 또는 does not 뒤에 동사원형을 쓴다.',
      '3인칭 단수 현재라는 정보는 does 가 이미 맡고 있다.',
      '동사에 -s 를 또 붙이면 같은 표시가 두 번 나오므로 goes 는 틀린다.',
    ],
    targetTimeSec: 110,
    skillTags: ['일반동사', '부정문', '서술형'],
  },

  /* ── II-1. 과거 · 미래 · 진행 ── */
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"I ( ) my grandmother last Sunday." 의 빈칸에 알맞은 동사 형태와 그 근거로 옳은 것은?',
    choices: [
      {
        text: 'visited — last Sunday 는 이미 끝난 일을 가리키므로 과거시제를 쓴다.',
        fromConcept: '이미 끝난 일을 나타내는 시제를 과거시제라고 한다.',
      },
      { text: 'will visit — 지난 일에도 will 을 써서 나타낼 수 있다.', rule: 'concept_confusion' },
      { text: 'visit — 시간을 나타내는 말이 있으면 동사는 원형으로 쓴다.', rule: 'scope_error' },
      { text: 'visiting — -ing 형만 쓰면 지난 일을 나타낼 수 있다.', rule: 'concept_confusion' },
    ],
    answerIndex: 0,
    solutionSteps: [
      'will 은 앞으로 일어날 일에 쓴다. last Sunday 와 함께 쓸 수 없다.',
      '-ing 형은 be동사와 함께 써야 진행의 뜻을 가진다. 혼자서는 시제를 나타내지 못한다.',
      '시간을 나타내는 말이 있다고 해서 동사가 원형이 되지는 않는다.',
    ],
    targetTimeSec: 55,
    skillTags: ['과거시제', '시간 표현'],
  },
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '동사의 과거형에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '규칙 변화 동사는 동사원형 뒤에 -ed 를 붙여 과거형을 만든다.',
        fromConcept: '과거시제를 나타내는 규칙 변화 동사는 동사원형 뒤에 -ed 를 붙여 만든다.',
      },
      {
        text: '-ed 규칙을 따르지 않는 동사를 불규칙동사라고 한다.',
        fromConcept: 'go 의 과거형이 went 인 것처럼 -ed 규칙을 따르지 않는 동사를 불규칙동사라고 한다.',
      },
      {
        text: 'go 의 과거형은 went 이다.',
        fromConcept: 'go 의 과거형이 went 인 것처럼 -ed 규칙을 따르지 않는 동사를 불규칙동사라고 한다.',
      },
      { text: '모든 동사는 -ed 만 붙이면 과거형이 되므로 goed 도 옳다.', rule: 'scope_error' },
    ],
    answerIndex: 3,
    solutionSteps: [
      '-ed 규칙은 규칙 변화 동사에만 해당한다. "모든 동사"로 넓히면 틀린다.',
      'go 는 불규칙동사라서 과거형이 went 다. goed 라는 형태는 없다.',
    ],
    targetTimeSec: 55,
    skillTags: ['과거시제', '불규칙동사'],
  },
  {
    unitOrder: 3,
    difficulty: 'advanced',
    format: 'step',
    stem: '"Now I am reading a book." 과 "Yesterday I read a book." 이 가리키는 때가 어떻게 다른지, 두 문장에 쓰인 동사 형태와 연결해 서술하시오.',
    answer: '앞 문장은 be동사 뒤에 -ing 형을 붙인 현재진행형이라 지금 진행 중인 일을 가리키고, 뒤 문장은 과거형을 써서 이미 끝난 일을 가리킨다.',
    solutionSteps: [
      'am reading 은 be동사 + -ing 형이므로 현재진행형이다.',
      '현재진행형은 말하는 지금 진행 중인 일을 나타낸다.',
      'read 는 여기서 과거형으로 쓰여 어제 끝난 일을 나타낸다.',
    ],
    targetTimeSec: 115,
    skillTags: ['현재진행형', '과거시제', '서술형'],
  },

  /* ── III-1. 조동사 ── */
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"She can ( ) very well." 의 빈칸에 알맞은 형태와 그 근거로 옳은 것은? (sing 을 활용)',
    choices: [
      {
        text: 'sing — 조동사 뒤에는 주어와 상관없이 동사원형을 쓴다.',
        fromConcept: '조동사 뒤에는 주어가 무엇이든 항상 동사원형을 쓴다.',
      },
      { text: 'sings — 주어가 3인칭 단수이므로 조동사 뒤에도 -s 를 붙인다.', rule: 'concept_confusion' },
      { text: 'to sing — 조동사 뒤에는 to부정사를 쓴다.', rule: 'concept_confusion' },
      { text: 'singing — 조동사 뒤에는 항상 -ing 형을 쓴다.', rule: 'scope_error' },
    ],
    answerIndex: 0,
    solutionSteps: [
      '3인칭 단수의 -s 는 조동사가 없는 일반동사 문장에서만 붙인다.',
      'can 뒤에 오는 것은 to부정사도 -ing 형도 아닌 동사원형이다.',
    ],
    targetTimeSec: 50,
    skillTags: ['조동사', '동사원형'],
  },
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: 'must 와 have to 에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '의무를 나타낼 때 must 는 have to 로 바꾸어 쓸 수 있다.',
        fromConcept: '의무를 나타내는 조동사 must 는 have to 로 바꾸어 쓸 수 있다.',
      },
      {
        text: 'must not 은 하지 말라는 금지를 뜻한다.',
        fromConcept: '조동사 must 의 부정인 must not 은 금지를 뜻하지만, do not have to 는 그럴 필요가 없다는 뜻이다.',
      },
      {
        text: 'do not have to 는 그럴 필요가 없다는 뜻이다.',
        fromConcept: '조동사 must 의 부정인 must not 은 금지를 뜻하지만, do not have to 는 그럴 필요가 없다는 뜻이다.',
      },
      { text: 'must not 과 do not have to 는 뜻이 같아 서로 바꾸어 쓸 수 있다.', rule: 'concept_confusion' },
    ],
    answerIndex: 3,
    solutionSteps: [
      '긍정문에서는 must 와 have to 를 바꿔 쓸 수 있다. 여기까지만 보고 부정문도 같다고 넘겨짚으면 틀린다.',
      'must not 은 금지, do not have to 는 불필요다. 뜻이 정반대에 가깝다.',
    ],
    targetTimeSec: 60,
    skillTags: ['조동사', 'must', '부정문'],
  },

  /* ── IV-1. 비교급과 최상급 ── */
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"This book is ( ) than that one." 의 빈칸에 알맞은 것은? (interesting 을 활용)',
    choices: [
      {
        text: 'more interesting — 음절이 긴 형용사는 앞에 more 를 놓아 비교급을 만든다.',
        fromConcept: '음절이 긴 형용사는 앞에 more 를 놓아 비교급을 만들고 most 를 놓아 최상급을 만든다.',
      },
      { text: 'interestinger — 모든 형용사는 뒤에 -er 을 붙여 비교급을 만든다.', rule: 'scope_error' },
      { text: 'most interesting — than 앞에는 최상급을 쓴다.', rule: 'concept_confusion' },
      { text: 'interesting — 비교하는 문장에서도 형용사는 원래 형태 그대로 쓴다.', rule: 'partial_truth' },
    ],
    answerIndex: 0,
    solutionSteps: [
      '-er 은 음절이 짧은 형용사에 붙인다. interesting 은 길어서 more 를 앞에 놓는다.',
      'than 이 보이면 최상급이 아니라 비교급 자리다.',
      '비교하는 문장에서 형용사를 원래 형태로 두면 견주는 뜻이 사라진다.',
    ],
    targetTimeSec: 55,
    skillTags: ['비교급', 'more'],
  },
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '비교급과 최상급에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '두 대상을 견주어 정도가 더함을 나타내는 형태가 비교급이다.',
        fromConcept: '두 대상을 견주어 정도가 더함을 나타내는 형용사나 부사의 형태를 비교급이라고 한다.',
      },
      {
        text: '셋 이상 가운데 정도가 가장 높음을 나타내는 형태가 최상급이다.',
        fromConcept: '셋 이상 가운데 정도가 가장 높음을 나타내는 형태를 최상급이라고 한다.',
      },
      {
        text: '음절이 짧은 형용사는 뒤에 -er 을 붙여 비교급을 만든다.',
        fromConcept: '음절이 짧은 형용사는 뒤에 -er 을 붙여 비교급을 만들고 -est 를 붙여 최상급을 만든다.',
      },
      { text: '최상급 뒤에는 than 을 쓰고 비교급 앞에는 the 를 쓴다.', rule: 'concept_confusion' },
    ],
    answerIndex: 3,
    solutionSteps: [
      'than 은 비교급 뒤에, the 는 최상급 앞에 쓴다.',
      '4번은 둘의 자리를 서로 바꿔 놓은 진술이다.',
    ],
    targetTimeSec: 60,
    skillTags: ['비교급', '최상급', 'than'],
  },
  {
    unitOrder: 5,
    difficulty: 'advanced',
    format: 'step',
    stem: '"Mina is taller than Suji." 를 "미나가 반에서 가장 키가 크다"는 뜻의 문장으로 바꾸려고 한다. 무엇을 어떻게 바꿔야 하는지 서술하시오.',
    answer: 'taller 를 최상급 tallest 로 바꾸고 그 앞에 the 를 붙이며, than Suji 는 in her class 처럼 범위를 나타내는 말로 바꾼다.',
    solutionSteps: [
      'tall 은 음절이 짧은 형용사이므로 -est 를 붙여 tallest 를 만든다.',
      '최상급 앞에는 보통 the 를 쓴다.',
      'than 은 두 대상을 견줄 때 쓰는 말이라 최상급 문장에 그대로 남기면 틀린다.',
    ],
    targetTimeSec: 120,
    skillTags: ['최상급', 'the', '서술형'],
  },

  /* ── V-1. to부정사와 동명사 ── */
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"I enjoy ( ) with my friends." 의 빈칸에 알맞은 것은? (talk 을 활용)',
    choices: [
      {
        text: 'talking — enjoy 는 동명사를 목적어로 쓴다.',
        fromConcept: 'want 와 decide 는 뒤에 to부정사를 목적어로 쓰고, enjoy 와 finish 는 동명사를 목적어로 쓴다.',
      },
      { text: 'to talk — 모든 동사는 뒤에 to부정사를 목적어로 쓴다.', rule: 'scope_error' },
      { text: 'talk — 목적어 자리에는 동사원형을 그대로 쓴다.', rule: 'concept_confusion' },
      { text: 'talked — 목적어 자리에는 앞 동사의 시제에 맞춰 과거형을 쓴다.', rule: 'concept_confusion' },
    ],
    answerIndex: 0,
    solutionSteps: [
      '목적어로 to부정사를 쓰는 동사는 want, decide 같은 것들이다. enjoy 는 여기에 들지 않는다.',
      '동사원형이나 과거형은 다른 동사의 목적어 자리에 그대로 올 수 없다.',
    ],
    targetTimeSec: 50,
    skillTags: ['동명사', 'to부정사', '목적어'],
  },
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'short',
    stem: '"( ) books is fun." 에서 read 를 주어 자리에 명사처럼 쓰려면 어떤 형태로 바꿔야 하는지 영어로 쓰시오.',
    answer: 'reading',
    solutionSteps: [
      '동사원형에 -ing 를 붙이면 명사처럼 쓰는 동명사가 된다.',
      '주어 자리의 동명사는 단수 취급이라 뒤에 is 가 왔다.',
      'read 를 그대로 두면 주어 자리에 동사가 그냥 놓이게 되어 문장이 성립하지 않는다.',
    ],
    targetTimeSec: 40,
    skillTags: ['동명사', '주어'],
  },
  {
    unitOrder: 6,
    difficulty: 'advanced',
    format: 'step',
    stem: '"Playing the piano is hard." 에서 주어가 무엇인지 밝히고, 동사가 are 가 아니라 is 인 이유를 서술하시오.',
    answer: '주어는 동명사 Playing the piano 전체이며, 주어 자리에 온 동명사는 단수로 취급하므로 단수 동사 is 를 쓴다.',
    solutionSteps: [
      '동사원형에 -ing 를 붙인 동명사는 명사처럼 주어가 될 수 있다.',
      'piano 를 주어로 보면 안 된다 — 주어는 Playing the piano 라는 덩어리 전체다.',
      '주어 자리의 to부정사와 동명사는 단수로 취급하므로 is 를 쓴다.',
    ],
    targetTimeSec: 115,
    skillTags: ['동명사', '수일치', '서술형'],
  },

  /* ── VI-1. 글의 흐름 읽기 ── */
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '글을 읽다가 "Many animals sleep in winter. However, ..." 를 만났다. However 뒤에 이어질 내용에 대한 예상으로 옳은 것은?',
    choices: [
      {
        text: '앞 문장과 반대되는 내용이 이어진다.',
        fromConcept: '앞의 내용과 반대되는 내용이 이어짐을 알려 주는 however 나 but 같은 말을 역접 신호어라고 한다.',
      },
      { text: '앞 문장을 뒷받침하는 구체적인 예가 이어진다.', rule: 'concept_confusion' },
      { text: '앞 문장을 그대로 다시 말한다.', rule: 'concept_confusion' },
      { text: 'however 뒤에는 언제나 글 전체의 주제가 온다.', rule: 'scope_error' },
    ],
    answerIndex: 0,
    solutionSteps: [
      '예를 들겠다는 신호는 for example 이나 such as 다. however 가 아니다.',
      'however 는 흐름이 뒤집힌다는 신호이므로 앞 내용을 되풀이하지 않는다.',
      '주제는 되풀이되는 낱말과 제목으로 찾는 것이지, 신호어 하나로 정해지지 않는다.',
    ],
    targetTimeSec: 55,
    skillTags: ['독해 전략', '역접 신호어'],
  },
  {
    unitOrder: 7,
    difficulty: 'advanced',
    format: 'step',
    stem: '"Blue lobsters are very rare; only one in two million lobsters is blue." 에서 모르는 낱말 rare 의 뜻을 사전 없이 어떻게 짐작할 수 있는지 서술하시오.',
    answer: '뒤 문장이 이백만 마리 중 한 마리라는 단서를 주므로, rare 는 아주 드물다는 뜻으로 짐작할 수 있다.',
    solutionSteps: [
      '모르는 낱말이 나오면 먼저 앞뒤 문장이 주는 단서를 찾는다.',
      '뒤 문장이 수를 들어 그것이 얼마나 적은지 말해 주고 있다.',
      '따라서 rare 는 드물다는 뜻이다 — 이렇게 뜻을 짐작하는 것이 문맥추론이다.',
    ],
    targetTimeSec: 120,
    skillTags: ['독해 전략', '문맥추론', '서술형'],
  },
];

const ENGLISH: SubjectCurriculum = {
  subject: 'english',
  weeklyHours: 4,
  curriculumVer: '2022개정',
  units: UNITS,
  authored: AUTHORED,
};

export default ENGLISH;
