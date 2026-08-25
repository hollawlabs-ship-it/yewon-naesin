/**
 * 교육과정 — 영어 (중1 · 2학기)
 *
 * 담당: 영어 담당 선생님 (교무부). 이 파일의 소유자는 한 명이다.
 *
 * ⚠ **2학기 범위 전면 개정본이다.** 1학기 범위(be동사·일반동사·기본 시제)는 전부 걷어냈다.
 *   2학기 내신을 대비하는 앱인데 1학기 문법만 들어 있으면 아이가 열 이유가 없다.
 *   order 는 1부터 다시 매겼다 — 시드가 통째로 다시 심는다.
 *
 * ⚠ 여기 있는 문장과 문항은 **직접 작성한 것**이다. 교과서 지문이나 기출을 복제하지 않았다.
 *   조동사·to부정사·동명사·비교 표현 같은 문법 규칙은 저작물이 아니라 사실이고,
 *   설명 문장·예문·발문·선택지는 전부 새로 썼다 (CLAUDE.md 규칙 2).
 *
 * ⚠ 개념 문장은 **한국어**로 쓴다. 개념카드는 아이가 읽고 이해하는 것이고
 *   괄호넣기 채점도 한국어 기준이다. 영어 예문은 한국어 문장 안에 인용해 넣는다.
 *
 * ⚠ 어휘 암기는 개념카드로 만들지 않는다. 단어는 문장 단위 간격반복과 맞지 않고,
 *   내신 배점은 문법·독해가 크다.
 *
 * ⚠ 내신 영어는 결국 **배운 본문에서 나온다.** 여기 있는 공통 문항은 문법 규칙과
 *   독해 전략에만 집중한다. 본문 기반 문항은 아이가 유인물을 찍어 올린 뒤
 *   "내 자료" 단계에서 만들어진다.
 *
 * ⚠ 개념 문장에 숫자를 되도록 쓰지 않는다. 빈칸 엔진이 수치를 후보로 잡아
 *   `주어가 (   )인칭 단수이면` 처럼 영어를 하나도 묻지 않는 문항이 나온다.
 *   `3인칭 단수` 를 꼭 써야 하는 문장은 핵심 용어(조동사 등)가 함께 드러나게 쓴다.
 *
 * ⚠ standard_code 는 자리표시자다. NCIC에서 실제 코드를 받아 교체할 것.
 */
import type { AuthoredItem, CurriculumUnit, SubjectCurriculum } from './types';

/* ─────────────────── 단원과 개념 ─────────────────── */

const UNITS: CurriculumUnit[] = [
  {
    path: ['I. 조동사', '1. can · may · must · should'],
    standardCode: '9영-문법-01',
    order: 1,
    concepts: [
      '동사 앞에 놓여 능력이나 허가, 의무의 뜻을 더해 주는 can, may, must 같은 말을 조동사라고 한다.',
      '조동사 뒤에는 주어가 3인칭 단수여도 -s 를 붙이지 않고 동사원형을 쓴다.',
      '의무를 나타내는 must 는 have to 로 바꾸어 쓸 수 있으며, 주어가 he 나 she 이면 has to 를 쓴다.',
      'must not 은 하지 말라는 금지를 뜻하고, do not have to 는 그럴 필요가 없다는 뜻이다.',
      '충고나 조언을 나타내는 should 는 "You should sleep early." 처럼 쓴다.',
    ],
  },
  {
    path: ['II. to부정사', '1. 명사적 · 형용사적 · 부사적 용법'],
    standardCode: '9영-문법-02',
    order: 2,
    concepts: [
      '동사원형 앞에 to 를 붙여 명사나 형용사, 부사처럼 쓰는 말을 to부정사라고 한다.',
      'to부정사가 주어나 목적어, 보어 자리에 쓰여 "~하는 것" 으로 풀이되면 명사적 용법이다.',
      '앞의 명사를 꾸미며 "~할" 로 풀이되면 형용사적 용법이다.',
      '"~하기 위해서" 처럼 목적이나 이유를 나타내면 부사적 용법이다.',
    ],
  },
  {
    path: ['III. 동명사', '1. 동명사의 자리와 목적어'],
    standardCode: '9영-문법-03',
    order: 3,
    concepts: [
      '동사원형에 -ing 를 붙여 명사처럼 쓰는 말을 동명사라고 한다.',
      'enjoy, finish, mind 는 뒤에 오는 목적어로 동명사를 쓰고, want, decide, hope 는 to부정사를 쓴다.',
      '동사 뒤에서 그 동작의 대상이 되는 말을 목적어라고 한다.',
      '주어 자리에 온 to부정사와 동명사는 단수로 취급하며, 이렇게 주어와 동사의 수를 맞추는 것을 수일치라고 한다.',
    ],
  },
  {
    path: ['IV. 비교 표현', '1. 원급 · 비교급 · 최상급'],
    standardCode: '9영-문법-04',
    order: 4,
    concepts: [
      '형용사나 부사가 아무 변화 없이 원래 모습 그대로 쓰인 형태를 원급이라고 한다.',
      '두 대상을 견주어 정도가 더함을 나타내는 형태를 비교급이라고 하며, 그 뒤에 than 을 쓴다.',
      '셋 이상 가운데 정도가 가장 높음을 나타내는 형태를 최상급이라고 하며, 그 앞에 보통 the 를 쓴다.',
      '음절이 짧은 형용사는 뒤에 -er 과 -est 를 붙이지만, 음절이 긴 형용사는 앞에 more 와 most 를 놓아 비교급과 최상급을 만든다.',
      'good 이 better 와 best 로 바뀌는 것처럼 -er 과 -est 규칙을 따르지 않고 모양이 달라지는 형태를 불규칙형이라고 한다.',
      '두 대상의 정도가 같음을 나타낼 때는 "Tom is as tall as Sam." 처럼 as 와 as 사이에 원급을 쓴다.',
    ],
  },
  {
    path: ['V. 접속사', '1. 등위접속사와 종속접속사'],
    standardCode: '9영-문법-05',
    order: 5,
    concepts: [
      '낱말과 낱말, 문장과 문장을 이어 주는 말을 접속사라고 한다.',
      'and, but, or, so 처럼 앞뒤를 대등하게 이어 주는 접속사를 등위접속사라고 한다.',
      'when, because, if, that 처럼 한 문장을 다른 문장 속에 넣어 주는 접속사를 종속접속사라고 한다.',
      '"I was late because I missed the bus." 에서 because 가 이끄는 부분은 늦은 이유를 나타낸다.',
      '"If it rains tomorrow, we will stay home." 처럼 if 가 이끄는 조건절에서는 미래의 일도 현재시제로 쓴다.',
    ],
  },
  {
    path: ['VI. 문장의 형식', '1. 감각동사 · 수여동사 · 목적격보어'],
    standardCode: '9영-문법-06',
    order: 6,
    concepts: [
      '"This soup tastes good." 처럼 뒤에 부사가 아니라 형용사가 오는 look, sound, taste 같은 동사를 감각동사라고 한다.',
      'give, send, show 처럼 "누구에게 무엇을" 두 개의 목적어를 갖는 동사를 수여동사라고 한다.',
      '수여동사 뒤에서 "~에게" 에 해당하는 목적어를 간접목적어라고 하고, 그 뒤에 오는 "~을" 에 해당하는 목적어를 직접목적어라고 한다.',
      '"They call him Mike." 처럼 목적어 뒤에서 그 목적어를 설명해 주는 말을 목적격보어라고 한다.',
    ],
  },
  {
    path: ['VII. 독해 전략', '1. 지시어 · 연결어 · 요지'],
    standardCode: '9영-독해-01',
    order: 7,
    concepts: [
      '앞에 나온 말을 대신 가리키는 it, this, they 같은 말을 지시어라고 한다.',
      '글이 어느 방향으로 이어질지 미리 알려 주는 however, for example 같은 말을 연결어라고 한다.',
      'however 나 but 뒤에서 앞뒤 내용이 뒤집히는 흐름을 역접이라고 한다.',
      'for example 이나 such as 뒤에서 앞 문장을 뒷받침하는 예가 이어지는 흐름을 예시라고 한다.',
      '글에서 되풀이되는 낱말과 첫 문장, 끝 문장이 함께 가리키는 중심 생각을 글의 요지라고 한다.',
    ],
  },
];

/* ─────────────────── 응용·심화 문항 ─────────────────── */

const AUTHORED: AuthoredItem[] = [
  /* ── I. 조동사 ── */
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"She can ( ) the violin." 의 빈칸에 알맞은 것은? (play 를 활용)',
    choices: [
      {
        text: 'play — 조동사 뒤에는 주어가 3인칭 단수여도 동사원형을 쓴다.',
        fromConcept: '조동사 뒤에는 주어가 3인칭 단수여도 -s 를 붙이지 않고 동사원형을 쓴다.',
      },
      {
        text: 'plays — 주어 She 가 3인칭 단수이므로 조동사 뒤에도 -s 를 붙인다.',
        rule: 'concept_confusion',
        explanation: '-s 는 조동사가 없는 문장에서 붙이는 표시다. can 이 앞에 있으면 동사는 원형 그대로다.',
      },
      {
        text: 'to play — 조동사 뒤에는 to부정사를 쓴다.',
        rule: 'concept_confusion',
        explanation: 'to부정사를 목적어로 받는 것은 want, decide 같은 동사다. 조동사 뒤는 그 자리가 아니다.',
      },
      {
        text: 'playing — 조동사 뒤에는 -ing 형을 쓴다.',
        rule: 'scope_error',
        explanation: '-ing 형은 be동사와 함께 있을 때 진행의 뜻을 갖는다. can 뒤에 혼자 올 수 없다.',
      },
    ],
    answerIndex: 0,
    truthBasis: 'concept',
    solutionSteps: [
      'plays 를 골랐다면: 3인칭 단수의 -s 는 조동사가 없는 문장에서만 붙인다.',
      'to play 를 골랐다면: to부정사는 want, decide 같은 동사의 목적어 자리에 온다.',
      'playing 을 골랐다면: -ing 형은 be동사가 있어야 진행의 뜻이 된다.',
    ],
    targetTimeSec: 50,
    skillTags: ['조동사', '동사원형'],
  },
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '조동사의 뜻에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '의무를 나타내는 must 는 have to 로 바꾸어 쓸 수 있다.',
        fromConcept: '의무를 나타내는 must 는 have to 로 바꾸어 쓸 수 있으며, 주어가 he 나 she 이면 has to 를 쓴다.',
      },
      {
        text: 'must not 은 하지 말라는 금지를 뜻한다.',
        fromConcept: 'must not 은 하지 말라는 금지를 뜻하고, do not have to 는 그럴 필요가 없다는 뜻이다.',
      },
      {
        text: 'should 는 그렇게 하는 것이 좋겠다는 충고나 조언을 나타낸다.',
        fromConcept: '충고나 조언을 나타내는 should 는 "You should sleep early." 처럼 쓴다.',
      },
      {
        text: 'must not 과 do not have to 는 뜻이 같아 서로 바꾸어 쓸 수 있다.',
        rule: 'concept_confusion',
        explanation: '긍정문에서 must 와 have to 가 같다고 해서 부정형까지 같지는 않다. 금지와 불필요는 뜻이 정반대에 가깝다.',
      },
    ],
    answerIndex: 3,
    truthBasis: 'concept',
    solutionSteps: [
      '긍정문에서는 must 와 have to 를 바꿔 쓸 수 있다 — 여기까지만 보고 부정형도 같다고 넘겨짚으면 틀린다.',
      'must not 은 "하면 안 된다" 는 금지다.',
      'do not have to 는 "안 해도 된다" 는 불필요다. 두 문장은 정반대 행동을 시킨다.',
    ],
    targetTimeSec: 60,
    skillTags: ['조동사', 'must', '부정형'],
  },

  /* ── II. to부정사 ── */
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"I have something to eat." 에서 to eat 의 용법으로 옳은 것은?',
    choices: [
      {
        text: '형용사적 용법 — 앞의 명사 something 을 꾸며 "먹을" 로 풀이된다.',
        fromConcept: '앞의 명사를 꾸미며 "~할" 로 풀이되면 형용사적 용법이다.',
      },
      {
        text: '명사적 용법 — 주어나 목적어, 보어 자리에 쓰여 "먹는 것" 으로 풀이된다.',
        rule: 'concept_confusion',
        explanation: 'to eat 은 주어도 목적어도 아니다. 바로 앞의 명사 something 을 꾸미고 있다.',
      },
      {
        text: '부사적 용법 — "먹기 위해서" 라는 목적을 나타낸다.',
        rule: 'concept_confusion',
        explanation: '목적으로 풀이하면 "먹기 위해 무언가를 가지고 있다" 가 되어 뜻이 어색해진다. 꾸밈을 받는 명사가 바로 앞에 있다.',
      },
      {
        text: 'to부정사는 언제나 명사처럼만 쓰이므로 용법을 나눌 수 없다.',
        rule: 'scope_error',
        explanation: 'to부정사는 명사·형용사·부사 세 가지로 쓰인다. 하나로 좁히면 나머지 두 용법이 사라진다.',
      },
    ],
    answerIndex: 0,
    truthBasis: 'concept',
    solutionSteps: [
      'to부정사의 용법은 그 자리를 보고 가른다.',
      '앞에 꾸밈을 받는 명사(something)가 있으면 형용사적 용법이다.',
      '주어·목적어·보어 자리면 명사적 용법, 목적이나 이유를 나타내면 부사적 용법이다.',
    ],
    targetTimeSec: 60,
    skillTags: ['to부정사', '형용사적 용법'],
  },
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'short',
    stem: '"To read books ( ) fun." 의 빈칸에 알맞은 be동사를 한 단어로 쓰시오.',
    answer: 'is',
    solutionSteps: [
      '주어는 To read books 라는 to부정사 덩어리 전체다.',
      '주어 자리에 온 to부정사는 단수로 취급한다.',
      'books 가 복수라고 are 를 쓰면 틀린다 — books 는 주어가 아니라 read 의 목적어다.',
    ],
    targetTimeSec: 40,
    skillTags: ['to부정사', '명사적 용법', '수일치'],
  },

  /* ── III. 동명사 ── */
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"I enjoy ( ) with my friends." 의 빈칸에 알맞은 것은? (talk 을 활용)',
    choices: [
      {
        text: 'talking — enjoy 는 목적어로 동명사를 쓴다.',
        fromConcept: 'enjoy, finish, mind 는 뒤에 오는 목적어로 동명사를 쓰고, want, decide, hope 는 to부정사를 쓴다.',
      },
      {
        text: 'to talk — 모든 동사는 목적어로 to부정사를 쓴다.',
        rule: 'scope_error',
        explanation: 'to부정사를 목적어로 받는 동사는 want, decide, hope 쪽이다. "모든 동사" 로 넓히는 순간 틀린다.',
      },
      {
        text: 'talk — 목적어 자리에는 동사원형을 그대로 쓴다.',
        rule: 'concept_confusion',
        explanation: '동사원형은 조동사 뒤에 오는 형태다. 다른 동사의 목적어 자리에는 그대로 올 수 없다.',
      },
      {
        text: 'talked — 목적어 자리의 동사는 앞 동사의 시제에 맞춰 과거형으로 쓴다.',
        rule: 'concept_confusion',
        explanation: '목적어 자리는 시제를 표시하는 자리가 아니다. 시제는 앞의 enjoy 가 이미 맡고 있다.',
      },
    ],
    answerIndex: 0,
    truthBasis: 'concept',
    solutionSteps: [
      '어떤 형태가 목적어로 오는지는 앞의 동사가 정한다.',
      'enjoy, finish, mind 뒤에는 동명사가 온다.',
      'want, decide, hope 뒤에는 to부정사가 온다. 두 무리를 갈라서 외워 두어야 한다.',
    ],
    targetTimeSec: 50,
    skillTags: ['동명사', '목적어'],
  },
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'short',
    stem: '"He finished ( ) his homework." 에서 do 를 알맞은 형태로 고쳐 쓰시오.',
    answer: 'doing',
    solutionSteps: [
      'finish 는 목적어로 동명사를 쓰는 동사다.',
      '동사원형 do 에 -ing 를 붙여 doing 으로 만든다.',
      'to do 로 쓰면 틀린다 — to부정사를 목적어로 받는 동사는 want, decide, hope 쪽이다.',
    ],
    targetTimeSec: 40,
    skillTags: ['동명사', '목적어'],
  },

  /* ── IV. 비교 표현 ── */
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"This book is ( ) than that one." 의 빈칸에 알맞은 것은? (interesting 을 활용)',
    choices: [
      {
        text: 'more interesting — 음절이 긴 형용사는 앞에 more 를 놓아 비교급을 만든다.',
        fromConcept:
          '음절이 짧은 형용사는 뒤에 -er 과 -est 를 붙이지만, 음절이 긴 형용사는 앞에 more 와 most 를 놓아 비교급과 최상급을 만든다.',
      },
      {
        text: 'interestinger — 모든 형용사는 뒤에 -er 을 붙여 비교급을 만든다.',
        rule: 'scope_error',
        explanation: '-er 은 음절이 짧은 형용사에만 붙인다. interesting 처럼 긴 형용사는 앞에 more 를 놓는다.',
      },
      {
        text: 'most interesting — than 앞에는 최상급을 쓴다.',
        rule: 'concept_confusion',
        explanation: 'than 이 보이면 비교급 자리다. 최상급 앞에 오는 것은 the 다.',
      },
      {
        text: 'interesting — 견주는 문장에서도 형용사는 원급 그대로 쓴다.',
        rule: 'partial_truth',
        explanation: '원급을 그대로 쓰는 것은 as 와 as 사이에 넣을 때다. than 이 있으면 비교급으로 바꿔야 한다.',
      },
    ],
    answerIndex: 0,
    truthBasis: 'concept',
    solutionSteps: [
      'than 이 보이면 비교급 자리라는 뜻이다.',
      'interesting 은 음절이 길어 -er 을 붙이지 않고 앞에 more 를 놓는다.',
      '원급 그대로 두면 견주는 뜻이 사라진다.',
    ],
    targetTimeSec: 55,
    skillTags: ['비교급', 'more'],
  },
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '비교 표현에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '두 대상을 견주어 정도가 더함을 나타내는 형태가 비교급이고, 그 뒤에는 than 을 쓴다.',
        fromConcept: '두 대상을 견주어 정도가 더함을 나타내는 형태를 비교급이라고 하며, 그 뒤에 than 을 쓴다.',
      },
      {
        text: '셋 이상 가운데 정도가 가장 높음을 나타내는 형태가 최상급이고, 그 앞에는 보통 the 를 쓴다.',
        fromConcept: '셋 이상 가운데 정도가 가장 높음을 나타내는 형태를 최상급이라고 하며, 그 앞에 보통 the 를 쓴다.',
      },
      {
        text: '두 대상의 정도가 같음을 나타낼 때는 as 와 as 사이에 원급을 쓴다.',
        fromConcept: '두 대상의 정도가 같음을 나타낼 때는 "Tom is as tall as Sam." 처럼 as 와 as 사이에 원급을 쓴다.',
      },
      {
        text: '최상급 뒤에는 than 을 쓰고 비교급 앞에는 the 를 쓴다.',
        rule: 'concept_confusion',
        explanation: 'than 과 the 의 자리를 서로 바꿔 놓은 진술이다. than 은 비교급 뒤, the 는 최상급 앞이다.',
      },
    ],
    answerIndex: 3,
    truthBasis: 'concept',
    solutionSteps: [
      'than 은 두 대상을 견줄 때 쓰므로 비교급 뒤에 온다.',
      'the 는 가장 높은 하나를 가리키므로 최상급 앞에 온다.',
      '4번은 이 둘의 자리를 통째로 맞바꾼 문장이다.',
    ],
    targetTimeSec: 60,
    skillTags: ['비교급', '최상급', '원급'],
  },

  /* ── V. 접속사 ── */
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"I stayed home ( ) it was raining." 의 빈칸에 알맞은 접속사와 그 근거로 옳은 것은?',
    choices: [
      {
        text: 'because — 뒤에 집에 있게 된 이유가 오기 때문이다.',
        fromConcept: '"I was late because I missed the bus." 에서 because 가 이끄는 부분은 늦은 이유를 나타낸다.',
      },
      {
        text: 'so — so 뒤에는 그렇게 된 이유가 온다.',
        rule: 'causal_reversal',
        explanation: 'so 뒤에 오는 것은 이유가 아니라 결과다. 원인과 결과의 자리를 뒤집어 놓은 선택지다.',
      },
      {
        text: 'but — 앞뒤가 반대되는 내용이므로 but 을 쓴다.',
        rule: 'concept_confusion',
        explanation: '비가 온 것과 집에 있은 것은 반대되는 내용이 아니라 원인과 결과다.',
      },
      {
        text: 'if — 이유를 나타낼 때는 언제나 if 를 쓴다.',
        rule: 'scope_error',
        explanation: 'if 는 이유가 아니라 조건을 나타낸다. "비가 온다면" 과 "비가 왔기 때문에" 는 다른 말이다.',
      },
    ],
    answerIndex: 0,
    truthBasis: 'concept',
    solutionSteps: [
      '먼저 앞뒤 두 문장이 어떤 관계인지 본다 — 여기서는 원인과 결과다.',
      '이유를 이끄는 것은 because, 결과를 이끄는 것은 so 다.',
      'but 은 뒤집힘, if 는 조건이라 이 문장에는 맞지 않는다.',
    ],
    targetTimeSec: 55,
    skillTags: ['접속사', 'because', '종속접속사'],
  },
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'short',
    stem: '"If it ( ) tomorrow, we will stay home." 에서 rain 을 알맞은 형태로 고쳐 쓰시오.',
    answer: 'rains',
    solutionSteps: [
      'if 가 이끄는 조건절에서는 미래의 일도 현재시제로 쓴다.',
      '주어 it 은 3인칭 단수이므로 현재시제에서 rains 가 된다.',
      'tomorrow 가 있다고 will rain 으로 쓰면 틀린다 — will 은 뒤 문장에 이미 한 번 나왔다.',
    ],
    targetTimeSec: 45,
    skillTags: ['접속사', 'if', '조건절'],
  },

  /* ── VI. 문장의 형식 ── */
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"Your idea sounds ( )." 의 빈칸에 알맞은 것은? (good 을 활용)',
    choices: [
      {
        text: 'good — 감각동사 뒤에는 부사가 아니라 형용사가 온다.',
        fromConcept:
          '"This soup tastes good." 처럼 뒤에 부사가 아니라 형용사가 오는 look, sound, taste 같은 동사를 감각동사라고 한다.',
      },
      {
        text: 'well — 동사를 꾸미는 자리이므로 부사를 쓴다.',
        rule: 'concept_confusion',
        explanation: '이 자리는 동사를 꾸미는 자리가 아니라 주어의 상태를 설명하는 자리다. 그래서 형용사를 쓴다.',
      },
      {
        text: 'to be good — 감각동사 뒤에는 to부정사를 쓴다.',
        rule: 'concept_confusion',
        explanation: 'sounds 뒤에 필요한 것은 주어를 설명하는 형용사 하나다. to부정사가 들어갈 자리가 아니다.',
      },
      {
        text: 'goodly — 감각동사 뒤에는 언제나 -ly 를 붙인 형태를 쓴다.',
        rule: 'scope_error',
        explanation: '-ly 를 붙이면 부사가 된다. 감각동사 뒤에 부사를 놓는 것이 바로 시험에서 자주 묻는 오류다.',
      },
    ],
    answerIndex: 0,
    truthBasis: 'concept',
    solutionSteps: [
      'look, sound, taste, feel, smell 은 감각동사다.',
      '감각동사 뒤에 오는 말은 주어의 상태를 설명하므로 형용사여야 한다.',
      'well, goodly 처럼 부사를 넣으면 틀린다 — 내신에서 가장 자주 나오는 함정이다.',
    ],
    targetTimeSec: 50,
    skillTags: ['감각동사', '형용사'],
  },
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '"My mom gave me a letter." 에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: 'gave 는 목적어를 두 개 갖는 수여동사다.',
        fromConcept: 'give, send, show 처럼 "누구에게 무엇을" 두 개의 목적어를 갖는 동사를 수여동사라고 한다.',
      },
      {
        text: '"~에게" 에 해당하는 me 가 간접목적어다.',
        fromConcept:
          '수여동사 뒤에서 "~에게" 에 해당하는 목적어를 간접목적어라고 하고, 그 뒤에 오는 "~을" 에 해당하는 목적어를 직접목적어라고 한다.',
      },
      {
        text: '"~을" 에 해당하는 a letter 가 직접목적어다.',
        fromConcept:
          '수여동사 뒤에서 "~에게" 에 해당하는 목적어를 간접목적어라고 하고, 그 뒤에 오는 "~을" 에 해당하는 목적어를 직접목적어라고 한다.',
      },
      {
        text: 'me 는 gave 의 목적어가 아니라 a letter 를 설명하는 목적격보어다.',
        rule: 'concept_confusion',
        explanation: '목적격보어는 목적어의 상태를 설명하는 말이다. me 는 letter 를 설명하지 않고 letter 를 받은 사람이다.',
      },
    ],
    answerIndex: 3,
    truthBasis: 'concept',
    solutionSteps: [
      '수여동사 뒤에는 "누구에게" 와 "무엇을" 이 차례로 온다.',
      'me 는 받는 사람이므로 간접목적어, a letter 는 주는 물건이므로 직접목적어다.',
      '"They call him Mike." 의 Mike 처럼 목적어를 설명하는 말이 목적격보어다. me 는 그런 자리가 아니다.',
    ],
    targetTimeSec: 65,
    skillTags: ['수여동사', '간접목적어', '직접목적어'],
  },

  /* ── VII. 독해 전략 ── */
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '글을 읽다가 "Many animals sleep all winter. However, ..." 를 만났다. However 뒤에 이어질 내용에 대한 예상으로 옳은 것은?',
    choices: [
      {
        text: '앞 문장과 뒤집히는 내용이 이어진다.',
        fromConcept: 'however 나 but 뒤에서 앞뒤 내용이 뒤집히는 흐름을 역접이라고 한다.',
      },
      {
        text: '앞 문장을 뒷받침하는 구체적인 예가 이어진다.',
        rule: 'concept_confusion',
        explanation: '예가 이어진다는 신호는 for example 이나 such as 다. however 가 아니다.',
      },
      {
        text: '앞 문장을 그대로 다시 말한다.',
        rule: 'concept_confusion',
        explanation: 'however 는 흐름을 뒤집는 말이라 앞 내용을 되풀이하지 않는다.',
      },
      {
        text: 'however 뒤에는 언제나 글 전체의 요지가 온다.',
        rule: 'scope_error',
        explanation: '요지는 되풀이되는 낱말과 첫 문장·끝 문장으로 찾는 것이지, 연결어 하나로 정해지지 않는다.',
      },
    ],
    answerIndex: 0,
    truthBasis: 'concept',
    solutionSteps: [
      '연결어는 다음에 올 내용을 미리 알려 주는 표지판이다.',
      'however 와 but 은 흐름이 뒤집힌다는 표지판이다.',
      'for example, such as 는 예가 온다는 표지판이라 역할이 다르다.',
    ],
    targetTimeSec: 55,
    skillTags: ['독해 전략', '역접 연결어'],
  },
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '"My sister has two cats. She feeds them every morning." 에서 them 이 가리키는 것과 그 근거로 옳은 것은?',
    choices: [
      {
        text: 'two cats — them 은 앞에 나온 말을 대신 가리키는 지시어다.',
        fromConcept: '앞에 나온 말을 대신 가리키는 it, this, they 같은 말을 지시어라고 한다.',
      },
      {
        text: 'my sister — 지시어는 언제나 문장의 주어를 가리킨다.',
        rule: 'scope_error',
        explanation: '지시어가 늘 주어를 가리키지는 않는다. 게다가 them 은 복수인데 my sister 는 한 사람이다.',
      },
      {
        text: 'every morning — 지시어는 바로 앞에 있는 말을 가리킨다.',
        rule: 'concept_confusion',
        explanation: '위치만 보고 고르면 안 된다. 지시어는 대신 가리킬 수 있는 명사를 찾아야 하고, 시간을 나타내는 말은 그 대상이 아니다.',
      },
      {
        text: '가리키는 대상이 글에 없으므로 짐작할 수 없다.',
        rule: 'partial_truth',
        explanation: '대상이 글에 안 나오는 경우도 있지만, 여기서는 앞 문장에 two cats 가 분명히 있다.',
      },
    ],
    answerIndex: 0,
    truthBasis: 'concept',
    solutionSteps: [
      '지시어가 나오면 먼저 앞 문장에서 후보 명사를 찾는다.',
      'them 은 복수이므로 복수 명사인 two cats 와 짝이 맞는다.',
      '찾은 말을 지시어 자리에 넣어 읽었을 때 뜻이 통하는지 확인한다.',
    ],
    targetTimeSec: 55,
    skillTags: ['독해 전략', '지시어'],
  },

  /* ── 심화 (서술형 대비) ── */
  {
    unitOrder: 2,
    difficulty: 'advanced',
    format: 'step',
    stem: '"I went to the library to borrow a book." 에서 to borrow 의 용법이 무엇인지 밝히고, 그렇게 판단한 근거를 서술하시오.',
    answer:
      '부사적 용법이다. to borrow 가 "빌리기 위해서" 라는 목적을 나타내며, 앞의 명사를 꾸미지도 않고 주어나 목적어 자리에 오지도 않기 때문이다.',
    solutionSteps: [
      '먼저 to부정사가 문장에서 어느 자리에 있는지 본다.',
      '주어·목적어·보어 자리면 명사적 용법인데, 여기서는 그 자리가 아니다.',
      '바로 앞에 꾸밈을 받는 명사도 없으므로 형용사적 용법도 아니다.',
      '"~하기 위해서" 로 풀이되어 목적을 나타내므로 부사적 용법이다.',
    ],
    targetTimeSec: 120,
    skillTags: ['to부정사', '부사적 용법', '서술형'],
  },
  {
    unitOrder: 3,
    difficulty: 'advanced',
    format: 'step',
    stem: '"Playing the piano are hard." 에서 틀린 곳을 찾아 바르게 고치고, 왜 그렇게 고쳐야 하는지 서술하시오.',
    answer:
      'are 를 is 로 고친다. 주어는 piano 가 아니라 동명사 Playing the piano 전체이고, 주어 자리에 온 동명사는 단수로 취급하기 때문이다.',
    solutionSteps: [
      '동사 바로 앞의 낱말을 주어로 착각하지 않는다.',
      '주어는 Playing the piano 라는 동명사 덩어리 전체다.',
      '주어 자리에 온 동명사는 단수로 취급하므로 단수 동사 is 를 쓴다.',
    ],
    targetTimeSec: 115,
    skillTags: ['동명사', '수일치', '서술형'],
  },
  {
    unitOrder: 4,
    difficulty: 'advanced',
    format: 'step',
    stem: '"Mina is taller than Suji." 를 "미나가 반에서 가장 키가 크다" 는 뜻의 문장으로 바꾸려고 한다. 무엇을 어떻게 바꿔야 하는지 서술하시오.',
    answer: 'taller 를 최상급 tallest 로 바꾸고 그 앞에 the 를 붙이며, than Suji 는 in her class 처럼 범위를 나타내는 말로 바꾼다.',
    solutionSteps: [
      'tall 은 음절이 짧은 형용사이므로 -est 를 붙여 tallest 로 만든다.',
      '최상급 앞에는 보통 the 를 쓴다.',
      'than 은 두 대상을 견줄 때 쓰는 말이라 최상급 문장에 그대로 남기면 틀린다.',
      '가장 높은 대상을 고르는 범위(in her class)를 밝혀 준다.',
    ],
    targetTimeSec: 120,
    skillTags: ['최상급', 'the', '서술형'],
  },
  {
    unitOrder: 6,
    difficulty: 'advanced',
    format: 'step',
    stem: '"He gave me a book." 을 목적어가 하나인 문장으로 바꾸면 "He gave a book ( ) me." 가 된다. 빈칸에 알맞은 말을 쓰고, 어순이 어떻게 달라졌는지 서술하시오.',
    answer: '빈칸에는 to 가 들어간다. 직접목적어 a book 이 앞으로 오고 간접목적어 me 가 뒤로 가면서, 뒤로 간 간접목적어 앞에 to 가 붙는다.',
    solutionSteps: [
      '수여동사 문장에는 간접목적어(me)와 직접목적어(a book)가 차례로 있다.',
      '목적어를 하나로 줄이려면 직접목적어를 앞으로 보내고 간접목적어를 뒤로 보낸다.',
      '뒤로 간 간접목적어 앞에는 전치사가 필요하다 — give 는 to 를 쓴다.',
      '전치사 없이 "gave a book me" 로 쓰면 틀린다.',
    ],
    targetTimeSec: 130,
    skillTags: ['수여동사', '간접목적어', '어순', '서술형'],
  },
  {
    unitOrder: 7,
    difficulty: 'advanced',
    format: 'step',
    stem: '"Blue lobsters are very rare. Only one in two million lobsters is blue." 에서 모르는 낱말 rare 의 뜻을 사전 없이 어떻게 짐작할 수 있는지 서술하시오.',
    answer: '뒤 문장이 이백만 마리 가운데 한 마리라는 단서를 주므로, rare 는 아주 드물다는 뜻으로 짐작할 수 있다.',
    solutionSteps: [
      '모르는 낱말이 나오면 먼저 앞뒤 문장이 주는 단서를 찾는다.',
      '뒤 문장은 그것이 얼마나 적은지를 수로 보여 주고 있다.',
      '따라서 rare 는 "드문" 이라는 뜻이다.',
      '낱말 하나를 몰라 멈추지 말고 문장 전체의 흐름으로 뜻을 좁혀 간다.',
    ],
    targetTimeSec: 120,
    skillTags: ['독해 전략', '문맥 추론', '서술형'],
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
