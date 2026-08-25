/**
 * 교육과정 — 수학 (중1)
 *
 * 담당: 수학 담당 선생님 (교무부). 이 파일의 소유자는 한 명이다.
 *
 * ⚠ 여기 있는 문장과 문항은 **직접 작성한 것**이다. 교과서나 기출을 복제하지 않았다.
 *   표준 교육과정이 다루는 정의(소수, 절댓값, 동류항 …)는 저작물이 아니라 사실이고,
 *   발문·선택지·수치는 전부 새로 썼다 (CLAUDE.md 규칙 2).
 *
 * ⚠ standard_code 는 자리표시자다. NCIC에서 실제 코드를 받아 교체할 것.
 *
 * ⚠ 정답 검증 (CLAUDE.md 규칙 3)
 *   계산이 들어가는 문항은 전부 `scripts/verify_variant.py` (SymPy)로 답을 다시 계산해
 *   대조한 뒤에만 `verified: true` 를 붙였다. 사람이 손으로 켠 값이 하나도 없다.
 *   개념 정의를 묻는 4지선다 2문항은 SymPy가 풀 식이 없어 `truthBasis: 'concept'` 로
 *   두었다 — 이 문항들의 관문은 규칙 3이 아니라 규칙 4다 (types.ts, seed.ts 참고).
 *   숫자가 답에 관여하는 문항에는 절대 붙이지 않는다. 검증을 우회하는 뒷문이 아니다.
 *
 * ⚠ 4지선다 중 선택지가 "수"인 문항(일차방정식의 해)에는 fromConcept 이 없다.
 *   규칙 4가 막는 것은 근거 없는 *진술*이고, 여기 선택지는 진술이 아니라 SymPy가
 *   계산한 수다. 정답도 오답도 verify_variant.py 가 만든 값 그대로 쓴다
 *   (sign_error / off_by_one — src/engine/distractors.ts 의 mathDistractors 와 같은 규칙).
 *
 * ⚠ 수학은 정의가 말이 아니라 식이다.
 *   개념에는 `formulas` 로 공식을 나란히 붙였고(concepts[i] 와 같은 순서),
 *   기초 문항은 용어 괄호넣기가 아니라 아래 `TEMPLATES` 의 계산 문항이 대신한다.
 *   계산 절차는 개념카드가 아니라 `solutionTemplate`·`solutionSteps` 에 들어간다.
 *
 * ⚠ 발문의 수식은 LaTeX 렌더러가 아직 없으므로 화면에 그대로 보이는 평문으로 썼다.
 *   렌더러가 들어오면 $...$ 로 감싸는 작업이 필요하다 (types/index.ts 의 Item.stem 참고).
 */
import type { AuthoredItem, CurriculumUnit, MathTemplate, SubjectCurriculum } from './types';

/* ─────────────────── 단원과 개념 ─────────────────── */

const UNITS: CurriculumUnit[] = [
  {
    path: ['I. 수와 연산', '1. 소인수분해'],
    standardCode: '9수-수연산-01',
    order: 1,
    concepts: [
      '1과 자기 자신만을 약수로 가지는 1보다 큰 자연수를 소수라고 한다.',
      '자연수를 소수만의 곱으로 나타내는 것을 소인수분해라고 한다.',
      '두 자연수의 공약수 중에서 가장 큰 수를 최대공약수라고 한다.',
      '두 자연수의 공배수 중에서 가장 작은 수를 최소공배수라고 한다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      '',
      'N = a^m × b^n (a, b 는 서로 다른 소수)',
      'A = 2^a × 3^b, B = 2^c × 3^d 일 때 G = 2^min(a,c) × 3^min(b,d)',
      'L = 2^max(a,c) × 3^max(b,d), A × B = G × L',
    ],
  },
  {
    path: ['I. 수와 연산', '2. 정수와 유리수'],
    standardCode: '9수-수연산-02',
    order: 2,
    concepts: [
      '양의 정수와 0과 음의 정수를 통틀어 정수라고 한다.',
      '분모와 분자가 정수인 분수로 나타낼 수 있는 수를 유리수라고 한다.',
      '수직선 위에서 원점으로부터 어떤 수에 대응하는 점까지의 거리를 그 수의 절댓값이라고 한다.',
      '곱하여 1이 되는 두 수에서 한 수를 다른 수의 역수라고 한다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      '…, -3, -2, -1, 0, +1, +2, +3, …',
      'a/b (a, b 는 정수, b ≠ 0)',
      '|a| = a (a ≥ 0), |a| = -a (a < 0)',
      'a × 1/a = 1 (a ≠ 0)',
    ],
  },
  {
    path: ['II. 문자와 식', '1. 문자의 사용과 식의 계산'],
    standardCode: '9수-문자식-01',
    order: 3,
    concepts: [
      '수나 문자의 곱으로만 이루어진 식을 항이라고 한다.',
      '항에서 문자에 곱해진 수를 그 문자의 계수라고 한다.',
      '문자와 차수가 각각 같은 두 항을 동류항이라고 한다.',
      '차수가 1인 다항식을 일차식이라고 한다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      'ax = a × x (수와 문자의 곱)',
      'ax 에서 a 가 x 의 계수',
      'ax + bx = (a + b)x',
      'ax + b (a ≠ 0)',
    ],
  },
  {
    path: ['II. 문자와 식', '2. 일차방정식'],
    standardCode: '9수-문자식-02',
    order: 4,
    concepts: [
      '미지수의 값에 따라 참이 되기도 하고 거짓이 되기도 하는 등식을 방정식이라고 한다.',
      '미지수에 어떤 값을 대입해도 항상 참이 되는 등식을 항등식이라고 한다.',
      '등식의 한 변에 있는 항을 부호를 바꾸어 다른 변으로 옮기는 것을 이항이라고 한다.',
      '모든 항을 좌변으로 옮겨 정리했을 때 좌변이 일차식이 되는 방정식을 일차방정식이라고 한다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      'ax + b = c (x 의 값에 따라 참 또는 거짓)',
      '모든 x 에서 ax + b = cx + d 이면 a = c, b = d',
      'a + b = c ⇔ a = c - b',
      'ax + b = 0 (a ≠ 0), x = -b/a',
    ],
  },
  {
    path: ['III. 좌표평면과 그래프', '1. 좌표평면과 정비례·반비례'],
    standardCode: '9수-그래프-01',
    order: 5,
    concepts: [
      '좌표평면은 두 좌표축에 의해 네 부분으로 나뉘며 그 각각을 사분면이라고 한다.',
      '두 변수에서 한쪽이 2배, 3배가 될 때 다른 쪽도 2배, 3배가 되는 관계를 정비례라고 한다.',
      '두 변수에서 한쪽이 2배, 3배가 될 때 다른 쪽이 2분의 1배, 3분의 1배가 되는 관계를 반비례라고 한다.',
      '정비례 관계를 나타내는 그래프는 원점을 지나는 직선이다.',
      '반비례 관계를 나타내는 그래프는 좌표축에 가까워지지만 만나지 않는 한 쌍의 곡선이다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      '제1사분면 (+, +), 제2사분면 (-, +), 제3사분면 (-, -), 제4사분면 (+, -)',
      'y = ax (a ≠ 0), y/x = a 로 일정',
      'y = a/x (a ≠ 0), xy = a 로 일정',
      'y = ax 의 그래프 — 원점을 지나는 직선',
      'y = a/x 의 그래프 — 좌표축에 한없이 가까워지는 한 쌍의 곡선',
    ],
  },
  {
    path: ['IV. 기본 도형', '1. 기본 도형과 작도'],
    standardCode: '9수-도형-01',
    order: 6,
    concepts: [
      '선분을 이등분하는 점을 그 선분의 중점이라고 한다.',
      '두 직선이 만날 때 서로 마주 보는 두 각을 맞꼭지각이라고 하며 맞꼭지각의 크기는 서로 같다.',
      '눈금 없는 자와 컴퍼스만을 사용하여 도형을 그리는 것을 작도라고 한다.',
      '삼각형은 가장 긴 변의 길이가 나머지 두 변의 길이의 합보다 짧을 때에만 만들어진다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      'AM = MB = 1/2 × AB',
      '∠a = ∠c (맞꼭지각), ∠a + ∠b = 180°',
      '',
      'a ≤ b ≤ c 일 때 c < a + b',
    ],
  },
  {
    path: ['V. 평면도형과 입체도형', '1. 부채꼴과 입체도형의 성질'],
    standardCode: '9수-도형-02',
    order: 7,
    concepts: [
      '다각형에서 이웃하지 않는 두 꼭짓점을 이은 선분을 대각선이라고 한다.',
      '원에서 두 반지름과 호로 둘러싸인 도형을 부채꼴이라고 한다.',
      '한 원에서 부채꼴의 호의 길이는 중심각의 크기에 정비례한다.',
      '한 직선을 축으로 하여 평면도형을 한 바퀴 돌릴 때 생기는 입체도형을 회전체라고 한다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      'n각형의 대각선의 총 개수 = n(n - 3)/2',
      '부채꼴의 넓이 S = 1/2 × r × l (r 은 반지름, l 은 호의 길이)',
      'l = 2πr × x/360, S = πr² × x/360 (x 는 중심각)',
      '',
    ],
  },
];

/* ─────────────────── 응용·심화 문항 ───────────────────
 *
 * `verified: true` 가 붙은 문항은 아래 식을 scripts/verify_variant.py 에 넣어
 * SymPy가 답을 다시 계산하게 한 뒤, 그 결과가 여기 적힌 answer 와 일치한 것들이다.
 * 검증에 쓴 식은 각 문항 위 주석에 남겨 두었다 — 값을 고치면 반드시 다시 돌려야 한다.
 */

const AUTHORED: AuthoredItem[] = [
  /* ── I-1. 소인수분해 ── */
  // 검증: Eq(x, gcd(a, b)), a=84, b=126 → 42
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'short',
    stem: '84와 126의 최대공약수를 구하시오.',
    answer: '42',
    solutionSteps: [
      '84 = 2 × 2 × 3 × 7, 126 = 2 × 3 × 3 × 7 로 소인수분해한다.',
      '공통인 소인수만 골라 곱한다: 2 × 3 × 7 = 42.',
      '소인수를 하나라도 빠뜨리면 42가 아니라 21이나 14가 나온다.',
    ],
    targetTimeSec: 60,
    skillTags: ['소인수분해', '최대공약수'],
    verified: true,
  },
  // 검증: Eq(x, lcm(a, b)), a=12, b=18 → 36
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'short',
    stem: '12와 18의 최소공배수를 구하시오.',
    answer: '36',
    solutionSteps: [
      '12 = 2 × 2 × 3, 18 = 2 × 3 × 3.',
      '각 소인수를 지수가 큰 쪽으로 골라 곱한다: 2 × 2 × 3 × 3 = 36.',
      '두 수를 그냥 곱하면 216이 되는데, 그건 공배수이긴 해도 가장 작은 공배수가 아니다.',
    ],
    targetTimeSec: 60,
    skillTags: ['소인수분해', '최소공배수'],
    verified: true,
  },
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '소수와 소인수분해에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '1과 자기 자신만을 약수로 가지는 1보다 큰 자연수를 소수라고 한다.',
        fromConcept: '1과 자기 자신만을 약수로 가지는 1보다 큰 자연수를 소수라고 한다.',
      },
      {
        text: '자연수를 소수만의 곱으로 나타내는 것을 소인수분해라고 한다.',
        fromConcept: '자연수를 소수만의 곱으로 나타내는 것을 소인수분해라고 한다.',
      },
      {
        text: '두 자연수의 공약수 중에서 가장 큰 수를 최대공약수라고 한다.',
        fromConcept: '두 자연수의 공약수 중에서 가장 큰 수를 최대공약수라고 한다.',
      },
      { text: '1은 약수가 하나뿐이므로 가장 작은 소수이다.', rule: 'concept_confusion' },
    ],
    answerIndex: 3,
    solutionSteps: [
      '소수는 "1보다 큰" 자연수 중에서만 고른다. 1은 여기서 애초에 빠진다.',
      '1은 소수도 합성수도 아니다. 가장 작은 소수는 2다.',
    ],
    targetTimeSec: 60,
    skillTags: ['소수', '소인수분해'],
    // 계산이 없는 정의 문항이라 SymPy가 풀 식이 없다. 관문은 규칙 4가 맡는다:
    // 참 진술 3개는 전부 인용된 개념 문장이고, 오답 1개는 훼손 규칙을 밝혔다.
    truthBasis: 'concept',
  },

  /* ── I-2. 정수와 유리수 ── */
  // 검증: Eq(x, a + b*c), a=-3, b=-5, c=2 → -13
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'short',
    stem: '(-3) + (-5) × 2 를 계산하시오.',
    answer: '-13',
    solutionSteps: [
      '곱셈을 먼저 한다: (-5) × 2 = -10.',
      '(-3) + (-10) = -13.',
      '앞에서부터 순서대로 (-3) + (-5) = -8 을 먼저 하면 -16 이 나온다. 곱셈이 먼저다.',
    ],
    targetTimeSec: 50,
    skillTags: ['정수의 계산', '연산 순서'],
    verified: true,
  },
  // 검증: Eq((a/b)*x, 1), a=-2, b=3 → -3/2
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'short',
    stem: '-2/3 의 역수를 구하시오. (기약분수로 답하시오)',
    answer: '-3/2',
    solutionSteps: [
      '역수는 곱해서 1이 되는 수이므로 분자와 분모를 바꾼다.',
      '-2/3 × (-3/2) = 1 이므로 역수는 -3/2 이다.',
      '부호까지 바꿔 3/2 라고 쓰면 곱이 -1 이 되어 역수가 아니다. 역수는 부호를 그대로 둔다.',
    ],
    targetTimeSec: 50,
    skillTags: ['유리수', '역수'],
    verified: true,
  },

  /* ── II-1. 문자의 사용과 식의 계산 ── */
  // 검증: Eq(x, 2*(3*a - 1) - 3*(a - 4)), a=-2 → 4
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'short',
    stem: 'x = -2 일 때, 2(3x - 1) - 3(x - 4) 의 값을 구하시오.',
    answer: '4',
    solutionSteps: [
      '먼저 식을 정리한다: 6x - 2 - 3x + 12 = 3x + 10.',
      'x = -2 를 대입하면 3 × (-2) + 10 = 4.',
      '-3(x - 4) 를 -3x - 12 로 잘못 풀면 3x - 14 가 되어 -20 이 나온다. 괄호 앞의 -는 괄호 안 -4 의 부호까지 바꾼다.',
    ],
    targetTimeSec: 70,
    skillTags: ['일차식의 계산', '식의 값', '분배법칙'],
    verified: true,
  },
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '문자를 사용한 식에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '수나 문자의 곱으로만 이루어진 식을 항이라고 한다.',
        fromConcept: '수나 문자의 곱으로만 이루어진 식을 항이라고 한다.',
      },
      {
        text: '항에서 문자에 곱해진 수를 그 문자의 계수라고 한다.',
        fromConcept: '항에서 문자에 곱해진 수를 그 문자의 계수라고 한다.',
      },
      {
        text: '문자와 차수가 각각 같은 두 항을 동류항이라고 한다.',
        fromConcept: '문자와 차수가 각각 같은 두 항을 동류항이라고 한다.',
      },
      { text: '문자만 같으면 차수가 달라도 동류항이므로 하나로 합칠 수 있다.', rule: 'scope_error' },
    ],
    answerIndex: 3,
    solutionSteps: [
      '동류항은 문자와 차수가 "둘 다" 같아야 한다.',
      'x 와 x의 제곱은 문자는 같지만 차수가 달라 동류항이 아니다. 합쳐서 하나의 항으로 쓸 수 없다.',
    ],
    targetTimeSec: 60,
    skillTags: ['항', '계수', '동류항'],
    // 위와 같다 — 정의를 묻는 문항이므로 규칙 4가 관문이다.
    truthBasis: 'concept',
  },

  /* ── II-2. 일차방정식 ── */
  // 검증: Eq(a*x - b, c*x + d), a=5, b=3, c=2, d=9 → 4
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'short',
    stem: '일차방정식 5x - 3 = 2x + 9 의 해를 구하시오.',
    answer: '4',
    solutionSteps: [
      '2x 를 좌변으로, -3 을 우변으로 이항한다: 5x - 2x = 9 + 3.',
      '3x = 12 이므로 x = 4.',
      '이항할 때 부호를 바꾸지 않으면 5x + 2x = 9 - 3 이 되어 x = 6/7 같은 엉뚱한 값이 나온다.',
    ],
    targetTimeSec: 60,
    skillTags: ['일차방정식', '이항'],
    verified: true,
  },
  // 검증: Eq(a*(x - b), x + c), a=3, b=2, c=4 → 5
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'step',
    stem: '일차방정식 3(x - 2) = x + 4 를 풀려고 한다. 괄호를 푼 다음 이항하여 해를 구하시오.',
    answer: '5',
    solutionSteps: [
      '1단계 — 괄호를 푼다: 3x - 6 = x + 4.',
      '2단계 — 이항한다: 3x - x = 4 + 6.',
      '3단계 — 2x = 10 이므로 x = 5.',
      '괄호를 풀 때 3을 앞의 x 에만 곱해 3x - 2 로 두면 x = 3 이 나온다. 3은 괄호 안 두 항 모두에 곱해진다.',
    ],
    targetTimeSec: 90,
    skillTags: ['일차방정식', '분배법칙', '이항'],
    verified: true,
  },
  // 검증: Eq(a*(x - b), x + c), a=4, b=1, c=8 → 4
  // 오답 선택지도 같은 스크립트가 만든 것 (sign_error, off_by_one)
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '일차방정식 4(x - 1) = x + 8 의 해로 옳은 것은?',
    choices: [
      { text: 'x = 4' },
      { text: 'x = -4', rule: 'sign_error' },
      { text: 'x = 5', rule: 'off_by_one' },
      { text: 'x = 3', rule: 'off_by_one' },
    ],
    answerIndex: 0,
    solutionSteps: [
      '괄호를 풀면 4x - 4 = x + 8, 이항하면 3x = 12, 따라서 x = 4.',
      'x = -4 는 이항할 때 부호를 한 번 덜 바꾼 값이다.',
      'x = 5, x = 3 은 12 ÷ 3 을 잘못 세어 하나씩 어긋난 값이다. 구한 해는 원래 식에 넣어 4 × 3 = 12 로 확인한다.',
    ],
    targetTimeSec: 70,
    skillTags: ['일차방정식', '이항', '검산'],
    verified: true,
  },

  /* ── III-1. 좌표평면과 정비례·반비례 ── */
  // 검증: Eq(x, (p/q)*r), p=-12, q=3, r=-5 → 20
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'short',
    stem: 'y 가 x 에 정비례하고 x = 3 일 때 y = -12 이다. x = -5 일 때 y 의 값을 구하시오.',
    answer: '20',
    solutionSteps: [
      '정비례이므로 y = ax 로 놓는다.',
      '-12 = a × 3 에서 a = -4.',
      'y = -4 × (-5) = 20. 음수 × 음수는 양수다 — 여기서 부호를 놓치면 -20 이 된다.',
    ],
    targetTimeSec: 70,
    skillTags: ['정비례', '비례상수'],
    verified: true,
  },
  // 검증: Eq(x, (a*b)/c), a=4, b=6, c=8 → 3
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'short',
    stem: 'y 가 x 에 반비례하고 x = 4 일 때 y = 6 이다. x = 8 일 때 y 의 값을 구하시오.',
    answer: '3',
    solutionSteps: [
      '반비례이므로 xy 의 값이 일정하다: 4 × 6 = 24.',
      '8 × y = 24 이므로 y = 3.',
      'x 가 2배가 되었으므로 y 는 2배가 아니라 1/2 배가 된다. 12 라고 답했다면 정비례로 푼 것이다.',
    ],
    targetTimeSec: 70,
    skillTags: ['반비례', '비례상수'],
    verified: true,
  },

  /* ── IV-1. 기본 도형과 작도 ── */
  // 검증: Eq((2*x - a) + b + (x + c), 180), a=10, b=90, c=40 → 20
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'short',
    stem: '한 직선 위의 점 O 에서 그은 두 반직선이 만드는 세 각의 크기가 차례로 (2x - 10)도, 90도, (x + 40)도 이다. x 의 값을 구하시오.',
    answer: '20',
    solutionSteps: [
      '한 점에서 직선의 한쪽에 모인 각의 합은 180도다.',
      '(2x - 10) + 90 + (x + 40) = 180 → 3x + 120 = 180.',
      '3x = 60 이므로 x = 20. 합을 360도로 두면 x = 80 이 나온다 — 한 바퀴가 아니라 반 바퀴다.',
    ],
    targetTimeSec: 80,
    skillTags: ['평각', '각의 크기', '방정식 활용'],
    verified: true,
  },
  // 검증: Eq(2*x, L), L=24 → 12 / Eq(2*x, AM), AM=12 → 6
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'short',
    stem: '길이가 24 cm 인 선분 AB 에서 점 M 은 선분 AB 의 중점이고, 점 N 은 선분 AM 의 중점이다. 선분 NM 의 길이는 몇 cm 인가?',
    answer: '6',
    solutionSteps: [
      '중점은 선분을 이등분하므로 AM = 24 ÷ 2 = 12 cm.',
      'N 이 AM 의 중점이므로 NM = 12 ÷ 2 = 6 cm.',
      '24 를 한 번만 반으로 나눠 12 라고 답하기 쉽다. 중점을 두 번 잡았으므로 반으로 두 번 나눈다.',
    ],
    targetTimeSec: 70,
    skillTags: ['중점', '선분의 길이'],
    verified: true,
  },

  /* ── V-1. 부채꼴과 입체도형 ── */
  // 검증: Eq(x*pi, 2*pi*r*(t/360)), r=9, t=80 → 4
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'short',
    stem: '반지름의 길이가 9 cm, 중심각의 크기가 80도인 부채꼴의 호의 길이가 a × (원주율) cm 일 때, a 의 값을 구하시오.',
    answer: '4',
    solutionSteps: [
      '호의 길이는 원의 둘레에서 중심각이 차지하는 만큼이다.',
      '2 × 9 × 80/360 = 18 × 2/9 = 4 이므로 호의 길이는 4 × (원주율) cm.',
      '반지름 9 를 그대로 둘레로 쓰면 2 를 곱하는 것을 빠뜨려 2 가 나온다.',
    ],
    targetTimeSec: 80,
    skillTags: ['부채꼴', '호의 길이', '중심각'],
    verified: true,
  },

  /* ── 심화 ── */
  // 검증: Eq((x - a)/2 + (x + b)/3, c), a=1, b=2, c=6 → 7
  {
    unitOrder: 4,
    difficulty: 'advanced',
    format: 'step',
    stem: '일차방정식 (x - 1)/2 + (x + 2)/3 = 6 을 풀려고 한다. 양변에 분모의 최소공배수를 곱하는 것부터 시작하여 해를 구하시오.',
    answer: '7',
    solutionSteps: [
      '1단계 — 분모 2와 3의 최소공배수 6을 양변에 곱한다: 3(x - 1) + 2(x + 2) = 36.',
      '2단계 — 괄호를 푼다: 3x - 3 + 2x + 4 = 36.',
      '3단계 — 정리하면 5x + 1 = 36, 5x = 35, x = 7.',
      '우변 6 에 6을 곱하지 않고 그대로 두면 5x + 1 = 6 이 되어 x = 1 이 나온다. 최소공배수는 양변 모두에 곱한다.',
    ],
    targetTimeSec: 130,
    skillTags: ['일차방정식', '분수 계수', '최소공배수'],
    verified: true,
  },
  // 검증: Eq((x - 1) + x + (x + 1), s), s=87 → 29 / Eq(x, m + 1), m=29 → 30
  {
    unitOrder: 4,
    difficulty: 'advanced',
    format: 'step',
    stem: '연속하는 세 자연수의 합이 87 이다. 가운데 수를 x 로 놓고 식을 세워 세 수 중 가장 큰 수를 구하시오.',
    answer: '30',
    solutionSteps: [
      '1단계 — 가운데 수를 x 로 놓으면 세 수는 x - 1, x, x + 1 이다.',
      '2단계 — (x - 1) + x + (x + 1) = 87 → 3x = 87 → x = 29.',
      '3단계 — 가장 큰 수는 x + 1 = 30.',
      '가운데 수 29 에서 멈추면 묻는 것을 놓친 것이다. 발문이 "가장 큰 수"인지 "가운데 수"인지 마지막에 다시 읽는다.',
    ],
    targetTimeSec: 130,
    skillTags: ['일차방정식 활용', '연속하는 수'],
    verified: true,
  },
  // 검증: Eq(x/3, b), b=-2 → -6 / Eq(x, 3*n), n=-6 → -18
  {
    unitOrder: 2,
    difficulty: 'advanced',
    format: 'step',
    stem: '어떤 수에 3을 곱해야 할 것을 잘못하여 3으로 나누었더니 -2 가 되었다. 바르게 계산한 값을 구하시오.',
    answer: '-18',
    solutionSteps: [
      '1단계 — 어떤 수를 x 라 하면 잘못한 계산은 x ÷ 3 = -2 이다.',
      '2단계 — 양변에 3을 곱하면 x = -6.',
      '3단계 — 바르게 계산하면 (-6) × 3 = -18.',
      '-2 × 3 = -6 에서 멈추면 "어떤 수"를 답한 것이다. 묻는 것은 바르게 계산한 값이므로 한 단계가 더 남아 있다.',
    ],
    targetTimeSec: 130,
    skillTags: ['정수의 계산', '잘못 계산한 문제'],
    verified: true,
  },
  // 검증: Eq(a/p, q), p=3, q=8 → 24 / Eq(x, k/r), k=24, r=12 → 2
  {
    unitOrder: 5,
    difficulty: 'advanced',
    format: 'step',
    stem: 'y 가 x 에 반비례하는 그래프가 점 (3, 8) 을 지난다. 이 그래프가 점 (12, k) 도 지날 때 k 의 값을 구하시오.',
    answer: '2',
    solutionSteps: [
      '1단계 — 반비례이므로 y = a/x 로 놓는다.',
      '2단계 — 점 (3, 8) 을 대입하면 8 = a/3 이므로 a = 24.',
      '3단계 — 점 (12, k) 를 대입하면 k = 24/12 = 2.',
      'a 를 8 ÷ 3 으로 구하면 비례상수가 뒤집힌다. 반비례에서는 x 와 y 를 곱해야 일정한 값이 나온다.',
    ],
    targetTimeSec: 140,
    skillTags: ['반비례', '그래프 위의 점', '비례상수'],
    verified: true,
  },
  // 검증: Eq(2*pi*r*(x/360), l*pi), r=6, l=5 → 150
  {
    unitOrder: 7,
    difficulty: 'advanced',
    format: 'step',
    stem: '반지름의 길이가 6 cm 인 부채꼴의 호의 길이가 5 × (원주율) cm 이다. 이 부채꼴의 중심각의 크기는 몇 도인지 구하시오.',
    answer: '150',
    solutionSteps: [
      '1단계 — 중심각을 x 도라 하면 호의 길이는 2 × 6 × x/360 × (원주율) 이다.',
      '2단계 — 12x/360 = 5 이므로 x = 5 × 360 ÷ 12.',
      '3단계 — x = 150 도.',
      '호의 길이를 원의 둘레 12 × (원주율) 와 비교해 보면 5/12, 360도의 5/12 가 150도다. 반지름 6 을 둘레로 잘못 쓰면 300도가 나온다.',
    ],
    targetTimeSec: 140,
    skillTags: ['부채꼴', '중심각', '호의 길이'],
    verified: true,
  },
];

/* ─────────────────── 계산 문항 템플릿 ───────────────────
 *
 * 수학 기초는 용어 괄호넣기가 아니라 **계산 문제**다. `항` 을 빈칸으로 뚫으면
 * 아이는 그 말을 외우고도 식을 하나도 못 푼다.
 *
 * 여기에 숫자를 적지 않는다. 범위(`params`)와 제약(`constraints`)만 적으면
 * SymPy 가 값을 뽑아 **직접 풀어서** 답과 풀이 단계를 만든다 (CLAUDE.md 규칙 3).
 * 통과하지 못한 템플릿은 `npm run build:math` 에서 걸러져 앱에 실리지 않는다.
 *
 * `constraints` 로 정수 해만 남긴다. 중1 기초에서 분수 해는 응용 이상이다.
 *
 * `solutionTemplate` 은 답이 아니라 **과정**이다. 이항 → 정리 → 나누기를
 * 한 줄에 한 단계씩 적는다. 답만 주면 아이는 왜 그렇게 되는지 모른다.
 *
 * 조사에 주의한다. 숫자 뒤에 은/는·이/가·을/를·와/과 를 붙이면 값에 따라
 * `3 를`, `7 과` 같은 틀린 조사가 나온다. 값이 들어가는 자리 뒤에는 조사를
 * 두지 않거나 형태가 변하지 않는 `에`, `도`, `부터` 만 쓴다.
 *
 * 이 리터럴은 scripts/build-math-items.mjs 가 정규식으로 읽는다. 이름(`TEMPLATES`)과
 * 형태를 바꾸지 말 것. 값은 리터럴만 쓰고 변수·계산식을 넣지 않는다.
 */

const TEMPLATES: MathTemplate[] = [
  /* ── I-1. 소인수분해 ── */
  {
    id: 'gcd_basic',
    unitOrder: 1,
    pattern: '두 수 {a}, {b} 의 최대공약수를 구하시오.',
    expression: 'Eq(x, gcd(a, b))',
    solveFor: 'x',
    params: { a: { range: [10, 99] }, b: { range: [10, 99] } },
    constraints: ['gcd(a, b) >= 3', 'Mod(a, b) != 0', 'Mod(b, a) != 0'],
    difficulty: 'basic',
    solutionTemplate: [
      '두 수를 각각 소인수분해한다.',
      '{a} 에도 있고 {b} 에도 있는 소인수만 골라 모두 곱한다.',
      '최대공약수는 {answer} 이다.',
      '구한 수로 두 수를 나누어 보면 나머지가 모두 0 이어야 한다.',
    ],
  },
  {
    id: 'lcm_applied',
    unitOrder: 1,
    pattern: '두 수 {a}, {b} 의 최소공배수를 구하시오.',
    expression: 'Eq(x, lcm(a, b))',
    solveFor: 'x',
    params: { a: { range: [4, 24] }, b: { range: [4, 24] } },
    constraints: ['gcd(a, b) > 1', 'Mod(a, b) != 0', 'Mod(b, a) != 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '두 수를 각각 소인수분해한다.',
      '나온 소인수를 모두 모으되 같은 소인수는 지수가 큰 쪽 하나만 남겨 곱한다.',
      '최소공배수는 {answer} 이다.',
      '두 수를 그냥 곱한 값도 공배수이기는 하지만 가장 작은 공배수가 아니다.',
    ],
  },

  /* ── I-2. 정수와 유리수 ── */
  {
    id: 'int_add_basic',
    unitOrder: 2,
    pattern: '다음을 계산하시오. {a} + {b}',
    expression: 'Eq(x, a + b)',
    solveFor: 'x',
    params: { a: { range: [-9, 9], exclude: [0] }, b: { range: [-9, 9], exclude: [0] } },
    constraints: ['a*b < 0'],
    difficulty: 'basic',
    solutionTemplate: [
      '부호가 서로 다른 두 수의 덧셈이다.',
      '두 수의 절댓값의 차를 먼저 구한다.',
      '절댓값이 더 큰 수의 부호를 그 차 앞에 붙인다.',
      '{a} + {b} = {answer}',
    ],
  },
  {
    id: 'int_mul_applied',
    unitOrder: 2,
    pattern: '다음을 계산하시오. {a} × ({b} + {c})',
    expression: 'Eq(x, a*(b + c))',
    solveFor: 'x',
    params: {
      a: { range: [-9, -2] },
      b: { range: [-9, 9], exclude: [0] },
      c: { range: [-9, 9], exclude: [0] },
    },
    constraints: ['b + c != 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '괄호가 있으므로 괄호 안을 먼저 계산한다.',
      '{b} + {c} 의 값을 구한다.',
      '{a} 에 그 값을 곱한다. 부호가 다른 두 수의 곱은 음수, 부호가 같은 두 수의 곱은 양수이다.',
      '{a} × ({b} + {c}) = {answer}',
      '괄호 안을 계산하기 전에 앞의 수를 괄호 안의 한 항에만 곱하면 안 된다.',
    ],
  },

  /* ── II-1. 문자의 사용과 식의 계산 ── */
  {
    id: 'subst_basic',
    unitOrder: 3,
    pattern: 'x = {p} 일 때 {a}x + {b} 의 값을 구하시오.',
    expression: 'Eq(y, a*p + b)',
    solveFor: 'y',
    params: {
      p: { range: [-9, 9], exclude: [0] },
      a: { range: [2, 9] },
      b: { range: [-9, 9], exclude: [0] },
    },
    difficulty: 'basic',
    solutionTemplate: [
      '{p} 값을 x 자리에 대입한다. 음수를 대입할 때는 반드시 괄호로 묶는다.',
      '먼저 {a} × ({p}) 곱셈부터 한다.',
      '남은 상수항을 더한다. 상수항이 음수면 그만큼 빼는 것과 같다.',
      '{a}x + {b} = {answer}',
    ],
  },
  {
    id: 'dist_applied',
    unitOrder: 3,
    pattern: 'x = {p} 일 때 {a}(x - {b}) 의 값을 구하시오.',
    expression: 'Eq(y, a*(p - b))',
    solveFor: 'y',
    params: {
      p: { range: [-9, 9], exclude: [0] },
      a: { range: [2, 9] },
      b: { range: [1, 9] },
    },
    difficulty: 'applied',
    solutionTemplate: [
      '괄호 안을 먼저 계산한다. x 자리에 {p} 값을 넣으면 괄호 안은 ({p}) - {b} 꼴이 된다.',
      '{a} 에 괄호 안의 값을 곱한다.',
      '{a}(x - {b}) = {answer}',
      '괄호를 먼저 풀어 계산해도 결과는 같다. 괄호 앞의 수는 괄호 안 두 항 모두에 곱해진다.',
    ],
  },
  {
    id: 'pow_advanced',
    unitOrder: 3,
    pattern: 'x = {p} 일 때 x^2 + {a}x + {b} 의 값을 구하시오.',
    expression: 'Eq(y, p**2 + a*p + b)',
    solveFor: 'y',
    params: {
      p: { range: [-9, -1] },
      a: { range: [2, 9] },
      b: { range: [-9, 9], exclude: [0] },
    },
    difficulty: 'advanced',
    solutionTemplate: [
      '{p} 값을 x 자리에 대입한다. 음수를 제곱할 때는 반드시 괄호로 묶는다.',
      '먼저 ({p})^2 값을 구한다. 음수의 제곱은 양수가 된다.',
      '다음으로 {a} × ({p}) 값을 구한다.',
      '마지막에 상수항까지 더한다.',
      'x^2 + {a}x + {b} = {answer}',
    ],
  },

  /* ── II-2. 일차방정식 ── */
  {
    id: 'linear_basic',
    unitOrder: 4,
    pattern: '일차방정식 {a}x + {b} = {c} 의 해를 구하시오.',
    expression: 'Eq(a*x + b, c)',
    solveFor: 'x',
    params: {
      a: { range: [2, 9] },
      b: { range: [-9, 9], exclude: [0] },
      c: { range: [-9, 9] },
    },
    constraints: ['Mod(c - b, a) == 0'],
    difficulty: 'basic',
    solutionTemplate: [
      '상수항을 우변으로 이항한다. 이항하면 부호가 바뀐다.',
      '{a}x = {c} - ({b})',
      '우변을 정리한 뒤 양변을 x 의 계수로 나눈다.',
      'x = {answer}',
      '구한 값을 원래 식에 도로 넣어 좌변과 우변이 같은지 확인한다.',
    ],
  },
  {
    id: 'linear_both_applied',
    unitOrder: 4,
    pattern: '일차방정식 {a}x + {b} = {c}x + {d} 의 해를 구하시오.',
    expression: 'Eq(a*x + b, c*x + d)',
    solveFor: 'x',
    params: {
      a: { range: [3, 9] },
      b: { range: [-9, 9], exclude: [0] },
      c: { range: [1, 5] },
      d: { range: [-9, 9], exclude: [0] },
    },
    constraints: ['a != c', 'Mod(d - b, a - c) == 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '미지수가 있는 항은 좌변으로, 상수항은 우변으로 이항한다.',
      '{a}x - {c}x = {d} - ({b})',
      '좌변과 우변을 각각 정리한다.',
      '양변을 x 의 계수로 나눈다.',
      'x = {answer}',
    ],
  },
  {
    id: 'linear_frac_advanced',
    unitOrder: 4,
    pattern: '일차방정식 ({a}x - {b})/{d} = {c} 의 해를 구하시오.',
    expression: 'Eq((a*x - b)/d, c)',
    solveFor: 'x',
    params: {
      a: { range: [2, 6] },
      b: { range: [1, 9] },
      c: { range: [1, 9] },
      d: { range: [2, 5] },
    },
    constraints: ['Mod(c*d + b, a) == 0'],
    difficulty: 'advanced',
    solutionTemplate: [
      '양변에 분모를 곱하여 분수를 없앤다.',
      '{a}x - {b} = {c} × {d}',
      '우변을 계산한 뒤 상수항을 우변으로 이항한다.',
      '양변을 x 의 계수로 나눈다.',
      'x = {answer}',
      '분모를 곱할 때 우변에도 똑같이 곱해야 한다. 한쪽에만 곱하면 등식이 깨진다.',
    ],
  },

  /* ── III-1. 좌표평면과 정비례·반비례 ── */
  {
    id: 'propto_basic',
    unitOrder: 5,
    pattern: 'y 가 x 에 정비례하고 x = {p} 일 때 y = {q} 이다. x = {r} 일 때 y 의 값을 구하시오.',
    expression: 'Eq(k*p, q*r)',
    solveFor: 'k',
    params: {
      p: { range: [2, 9] },
      q: { range: [-24, 24], exclude: [0] },
      r: { range: [-9, 9], exclude: [0] },
    },
    constraints: ['Mod(q, p) == 0', 'r != p'],
    difficulty: 'basic',
    solutionTemplate: [
      '정비례 관계이므로 y = ax 꼴로 놓는다.',
      '주어진 x 값과 y 값을 대입하여 비례상수 a 부터 구한다.',
      '구한 a 에 새로운 x 값을 곱한다.',
      'y = {answer}',
    ],
  },
  {
    id: 'inverse_applied',
    unitOrder: 5,
    pattern: 'y 가 x 에 반비례하고 x = {p} 일 때 y = {q} 이다. x = {r} 일 때 y 의 값을 구하시오.',
    expression: 'Eq(k*r, p*q)',
    solveFor: 'k',
    params: {
      p: { range: [2, 9] },
      q: { range: [-12, 12], exclude: [0] },
      r: { range: [2, 12] },
    },
    constraints: ['Mod(p*q, r) == 0', 'r != p'],
    difficulty: 'applied',
    solutionTemplate: [
      '반비례 관계이므로 x 와 y 의 곱이 항상 일정하다.',
      '{p} × ({q}) 값이 비례상수가 된다.',
      '그 값을 새로운 x 값으로 나눈다.',
      'y = {answer}',
      'x 가 커지면 y 는 작아진다. 정비례처럼 곱하면 답이 뒤집힌다.',
    ],
  },

  /* ── IV-1. 기본 도형과 작도 ── */
  {
    id: 'angle_basic',
    unitOrder: 6,
    pattern: '한 직선 위에 이웃한 두 각 중 한 각의 크기가 {a} 도일 때 다른 한 각의 크기를 구하시오.',
    expression: 'Eq(x + a, 180)',
    solveFor: 'x',
    params: { a: { range: [20, 160] } },
    difficulty: 'basic',
    solutionTemplate: [
      '한 직선 위에 이웃한 두 각의 크기의 합은 평각이므로 180 도이다.',
      'x + {a} = 180',
      '{a} 만큼을 우변으로 이항한다.',
      'x = {answer}',
    ],
  },
  {
    id: 'angle_applied',
    unitOrder: 6,
    pattern: '한 직선 위의 한 점에서 그은 두 반직선이 세 각을 만든다. 세 각의 크기가 차례로 {a} 도, 2x 도, {b} 도일 때 x 의 값을 구하시오.',
    expression: 'Eq(a + 2*x + b, 180)',
    solveFor: 'x',
    params: { a: { range: [20, 80] }, b: { range: [20, 80] } },
    constraints: ['180 - a - b > 0', 'Mod(180 - a - b, 2) == 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '세 각을 모두 더하면 평각이므로 180 도이다.',
      '{a} + 2x + {b} = 180',
      '상수항을 우변으로 이항하면 2x 값이 나온다.',
      '양변을 2 로 나눈다.',
      'x = {answer}',
      '합을 360 도로 두면 한 바퀴가 되어 버린다. 평각은 반 바퀴다.',
    ],
  },

  /* ── V-1. 부채꼴과 입체도형 ── */
  {
    id: 'diagonal_basic',
    unitOrder: 7,
    pattern: '{n}각형의 대각선의 총 개수를 구하시오.',
    expression: 'Eq(x, n*(n - 3)/2)',
    solveFor: 'x',
    params: { n: { range: [5, 12] } },
    difficulty: 'basic',
    solutionTemplate: [
      '한 꼭짓점에서 자기 자신과 이웃한 두 꼭짓점에는 대각선을 그을 수 없다.',
      '한 꼭짓점에서 그을 수 있는 대각선의 개수는 {n} - 3 이다.',
      '꼭짓점이 {n} 개이므로 {n} × ({n} - 3) 개를 세게 되는데, 같은 대각선을 두 번 센 셈이다.',
      '2 로 나누면 {answer} 개이다.',
    ],
  },
  {
    id: 'sector_applied',
    unitOrder: 7,
    pattern: '원 전체의 중심각을 {n} 등분하여 만든 부채꼴이 있다. 이 부채꼴의 중심각의 크기를 구하시오.',
    expression: 'Eq(n*x, 360)',
    solveFor: 'x',
    params: { n: { range: [3, 12] } },
    constraints: ['Mod(360, n) == 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '한 원에서 부채꼴의 호의 길이는 중심각의 크기에 정비례한다.',
      '원 전체의 중심각은 360 도이다.',
      '360 도를 {n} 등분한다.',
      '중심각의 크기는 {answer} 도이다.',
    ],
  },
];

const MATH: SubjectCurriculum = {
  subject: 'math',
  weeklyHours: 4,
  curriculumVer: '2022개정',
  units: UNITS,
  authored: AUTHORED,
  templates: TEMPLATES,
};

export default MATH;
