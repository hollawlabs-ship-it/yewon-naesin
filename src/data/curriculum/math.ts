/**
 * 교육과정 — 수학 (중1 · 2학기)
 *
 * 담당: 수학 담당 선생님 (교무부). 이 파일의 소유자는 한 명이다.
 *
 * ⚠ 2학기 전면 개정본이다. 1학기 범위(소인수분해·정수와 유리수·문자와 식·
 *   일차방정식·좌표평면)는 이 파일에서 전부 걷어냈다. 2022 개정 교육과정 기준
 *   중1 2학기는 **기하와 통계**다 — 기본 도형, 위치 관계와 평행선, 작도와 합동,
 *   다각형, 원과 부채꼴, 입체도형, 자료의 정리와 해석.
 *   시드는 개정본 번호로 통째로 다시 심긴다 (src/data/seed.ts 의 CURRICULUM_REVISION).
 *
 * ⚠ 여기 있는 문장과 문항은 **직접 작성한 것**이다. 교과서나 기출을 복제하지 않았다.
 *   표준 교육과정이 다루는 정의(맞꼭지각, 부채꼴, 상대도수 …)는 저작물이 아니라
 *   사실이고, 발문·선택지·수치는 전부 새로 썼다 (CLAUDE.md 규칙 2).
 *
 * ⚠ standard_code 는 자리표시자다. NCIC에서 실제 코드를 받아 교체할 것.
 *
 * ⚠ 정답 검증 (CLAUDE.md 규칙 3)
 *   계산이 들어가는 문항은 전부 `scripts/verify_variant.py` (SymPy)로 답을 다시 계산해
 *   대조한 뒤에만 `verified: true` 를 붙였다. 사람이 손으로 켠 값이 하나도 없다.
 *   검증에 쓴 식은 각 문항 위 주석에 남겨 두었다 — 값을 고치면 반드시 다시 돌린다.
 *   정의를 묻는 4지선다는 SymPy가 풀 식이 없어 `truthBasis: 'concept'` 로 두었다.
 *   이 문항들의 관문은 규칙 3이 아니라 규칙 4다 (types.ts, seed.ts 참고).
 *   숫자가 답에 관여하는 문항에는 절대 붙이지 않는다. 검증을 우회하는 뒷문이 아니다.
 *
 * ⚠ 4지선다 중 선택지가 "수"인 문항(정십이각형의 한 내각)에는 fromConcept 이 없다.
 *   규칙 4가 막는 것은 근거 없는 *진술*이고, 여기 선택지는 진술이 아니라 SymPy가
 *   계산한 수다. 오답은 아이가 실제로 저지르는 혼동(외각을 답함, 내각의 합을 답함,
 *   변의 개수를 잘못 넣음)을 그대로 재현했고 선택지마다 해설을 붙였다.
 *
 * ⚠ 수학은 정의가 말이 아니라 식이다.
 *   개념에는 `formulas` 로 공식을 나란히 붙였고(concepts[i] 와 같은 순서),
 *   기초 문항은 용어 괄호넣기가 아니라 아래 `TEMPLATES` 의 계산 문항이 대신한다.
 *   계산 절차는 개념카드가 아니라 `solutionTemplate`·`solutionSteps` 에 들어간다.
 *
 * ⚠ 발문의 수식은 LaTeX 렌더러가 아직 없으므로 화면에 그대로 보이는 평문으로 썼다.
 *   원주율은 템플릿에서 `pi`, 직접 쓴 문항에서 `(원주율)` 로 나타낸다.
 *   렌더러가 들어오면 $...$ 로 감싸는 작업이 필요하다 (types/index.ts 의 Item.stem 참고).
 */
import type { AuthoredItem, CurriculumUnit, MathTemplate, SubjectCurriculum } from './types';

/* ─────────────────── 단원과 개념 ─────────────────── */

const UNITS: CurriculumUnit[] = [
  {
    path: ['I. 기본 도형', '1. 점, 선, 면, 각'],
    standardCode: '9수-도형-01',
    order: 1,
    concepts: [
      '선분을 이등분하는 점을 그 선분의 중점이라고 한다.',
      '한 점에서 시작하여 한쪽 방향으로만 끝없이 뻗어 나가는 직선의 일부분을 반직선이라고 한다.',
      '크기가 180도인 각을 평각이라고 한다.',
      '두 직선이 한 점에서 만날 때 서로 마주 보는 두 각을 맞꼭지각이라고 한다.',
      '선분의 중점을 지나면서 그 선분에 수직인 직선을 그 선분의 수직이등분선이라고 한다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      'AM = MB = 1/2 × AB',
      '반직선 AB 와 반직선 BA 는 시작점이 달라 서로 다르다',
      '평각 = 180°, 직각 = 90°',
      '맞꼭지각의 크기는 서로 같다 (∠a = ∠c)',
      'l ⊥ AB 이고 AM = MB',
    ],
  },
  {
    path: ['I. 기본 도형', '2. 위치 관계와 평행선'],
    standardCode: '9수-도형-02',
    order: 2,
    concepts: [
      '한 평면 위의 두 직선이 서로 만나지 않을 때 두 직선은 평행하다고 한다.',
      '공간에서 두 직선이 만나지도 않고 평행하지도 않을 때 두 직선은 꼬인 위치에 있다고 한다.',
      '두 직선이 다른 한 직선과 만날 때 서로 같은 쪽에 있는 두 각을 동위각이라고 한다.',
      '두 직선이 다른 한 직선과 만날 때 서로 엇갈린 쪽에 있는 두 각을 엇각이라고 한다.',
      '평행한 두 직선이 다른 한 직선과 만나면 동위각의 크기는 서로 같다.',
      '평행한 두 직선이 다른 한 직선과 만나면 엇각의 크기는 서로 같다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      'l // m (두 직선의 위치 관계 — 만난다 또는 평행하다)',
      '꼬인 위치는 공간에서만 생긴다 (한 평면 위에 있지 않다)',
      '∠a 와 ∠e 는 동위각',
      '∠b 와 ∠h 는 엇각',
      'l // m ⇒ ∠a = ∠e',
      'l // m ⇒ ∠b = ∠h',
    ],
  },
  {
    path: ['I. 기본 도형', '3. 작도와 삼각형의 합동'],
    standardCode: '9수-도형-03',
    order: 3,
    concepts: [
      '눈금 없는 자와 컴퍼스만을 사용하여 도형을 그리는 것을 작도라고 한다.',
      '삼각형은 가장 긴 변의 길이가 나머지 두 변의 길이의 합보다 짧을 때에만 만들어진다.',
      '모양과 크기가 같아서 완전히 포개어지는 두 도형을 서로 합동이라고 한다.',
      '합동인 두 도형에서 서로 포개어지는 두 변을 대응변이라고 한다.',
      '두 삼각형은 세 변의 길이가 각각 같으면 서로 합동이다.',
      '두 삼각형은 두 변의 길이와 그 끼인각의 크기가 각각 같으면 서로 합동이다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      '',
      'a ≤ b ≤ c 일 때 c < a + b',
      '△ABC ≡ △DEF',
      'AB = DE, BC = EF, CA = FD',
      'SSS 합동',
      'SAS 합동',
    ],
  },
  {
    path: ['II. 평면도형의 성질', '1. 다각형'],
    standardCode: '9수-평면-01',
    order: 4,
    concepts: [
      '다각형에서 이웃하지 않는 두 꼭짓점을 이은 선분을 대각선이라고 한다.',
      '다각형에서 이웃한 두 변이 이루는 내부의 각을 그 다각형의 내각이라고 한다.',
      '다각형에서 한 변과 그 이웃한 변의 연장선이 이루는 각을 그 다각형의 외각이라고 한다.',
      'n각형의 내각의 크기의 합은 180도 × (n - 2) 이다.',
      '다각형의 외각의 크기의 합은 변의 개수와 상관없이 항상 360도이다.',
      '모든 변의 길이가 같고 모든 내각의 크기가 같은 다각형을 정다각형이라고 한다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      'n각형의 대각선의 총 개수 = n(n - 3)/2',
      '한 내각과 그 외각의 크기의 합 = 180°',
      '외각 = 180° - 내각',
      'S = 180(n - 2)',
      'S = 360',
      '정n각형의 한 내각 = 180(n - 2)/n, 한 외각 = 360/n',
    ],
  },
  {
    path: ['II. 평면도형의 성질', '2. 원과 부채꼴'],
    standardCode: '9수-평면-02',
    order: 5,
    concepts: [
      '원 위의 두 점을 잡을 때 나누어지는 원의 일부분을 호라고 한다.',
      '원에서 두 반지름과 호로 둘러싸인 도형을 부채꼴이라고 한다.',
      '부채꼴에서 두 반지름이 이루는 각을 그 부채꼴의 중심각이라고 한다.',
      '한 원에서 부채꼴의 호의 길이는 중심각의 크기에 정비례한다.',
      '한 원에서 부채꼴의 넓이는 중심각의 크기에 정비례한다.',
      '부채꼴의 넓이는 반지름의 길이와 호의 길이를 곱한 값의 절반이다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      '호 AB',
      '부채꼴 = 두 반지름 + 호',
      '중심각의 크기 x°',
      'l = 2πr × x/360',
      'S = πr² × x/360',
      'S = 1/2 × r × l',
    ],
  },
  {
    path: ['III. 입체도형의 성질', '1. 다면체와 회전체'],
    standardCode: '9수-입체-01',
    order: 6,
    concepts: [
      '다각형인 면으로만 둘러싸인 입체도형을 다면체라고 한다.',
      '두 밑면이 서로 평행하고 합동인 다면체를 각기둥이라고 한다.',
      '밑면이 다각형이고 옆면이 모두 삼각형인 다면체를 각뿔이라고 한다.',
      '한 직선을 축으로 하여 평면도형을 한 바퀴 돌릴 때 생기는 입체도형을 회전체라고 한다.',
      '기둥의 겉넓이는 두 밑넓이와 옆넓이를 모두 더한 값이다.',
      '기둥의 부피는 밑넓이와 높이를 곱한 값이다.',
      '뿔의 부피는 밑넓이와 높이를 곱한 값의 3분의 1이다.',
      '구의 겉넓이는 반지름의 길이를 두 번 곱한 값에 4와 원주율을 곱한 값이다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      'n각기둥 = (n + 2)면체',
      'n각기둥 — 꼭짓점 2n개, 모서리 3n개, 면 (n + 2)개',
      'n각뿔 — 꼭짓점 (n + 1)개, 모서리 2n개, 면 (n + 1)개',
      '회전축에 수직인 단면은 항상 원이다',
      'S = 2 × 밑넓이 + 옆넓이',
      'V = Sh',
      'V = 1/3 × Sh',
      'S = 4πr², V = 4/3 × πr³',
    ],
  },
  {
    path: ['IV. 통계', '1. 자료의 정리와 해석'],
    standardCode: '9수-통계-01',
    order: 7,
    concepts: [
      '자료를 줄기와 잎으로 나누어 나타낸 그림을 줄기와 잎 그림이라고 한다.',
      '변량을 일정한 간격으로 나눈 구간을 계급이라고 한다.',
      '각 계급에 속하는 자료의 개수를 그 계급의 도수라고 한다.',
      '계급과 그 계급의 도수를 표로 나타낸 것을 도수분포표라고 한다.',
      '도수분포표를 직사각형 모양의 그래프로 나타낸 것을 히스토그램이라고 한다.',
      '히스토그램에서 각 직사각형의 윗변의 중점을 차례로 이어 그린 그래프를 도수분포다각형이라고 한다.',
      '전체 도수에 대한 그 계급의 도수의 비율을 그 계급의 상대도수라고 한다.',
      '어떤 자료의 변량의 총합을 변량의 개수로 나눈 값을 그 자료의 평균이라고 한다.',
    ],
    /** concepts[i] 와 같은 순서. 식이 없는 개념은 빈 문자열 */
    formulas: [
      '줄기 = 큰 자리의 수, 잎 = 작은 자리의 수',
      '계급의 크기 = 계급의 양 끝값의 차',
      '도수의 총합 = 자료의 총 개수',
      '',
      '직사각형의 넓이 = 계급의 크기 × 도수',
      '도수분포다각형과 가로축이 둘러싼 넓이 = 히스토그램의 직사각형 넓이의 합',
      '상대도수 = 그 계급의 도수 ÷ 도수의 총합, 상대도수의 총합 = 1',
      '평균 = 변량의 총합 ÷ 변량의 개수',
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
  /* ── I-1. 점, 선, 면, 각 ── */
  // 검증: Eq(2*x, n*(n - 1)), n=4 → 6
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'short',
    stem: '어느 세 점도 한 직선 위에 있지 않은 서로 다른 네 점 A, B, C, D 가 있다. 이 중 두 점을 지나는 서로 다른 직선은 모두 몇 개인지 구하시오.',
    answer: '6',
    solutionSteps: [
      '두 점을 정하면 직선이 하나 정해진다. 네 점에서 두 점을 고르는 경우를 센다.',
      'A 에서 3 개, 남은 B 에서 2 개, 남은 C 에서 1 개로 모두 6 개다.',
      '12 라고 답했다면 직선 AB 와 직선 BA 를 다른 것으로 두 번 센 것이다. 직선에는 방향이 없다.',
      '4 라고 답했다면 네 점을 차례로 이은 사각형의 변만 센 것이다. 대각선 방향의 두 직선이 빠졌다.',
    ],
    targetTimeSec: 70,
    skillTags: ['점과 직선', '경우의 수'],
    verified: true,
  },
  // 검증: Eq(3*x + 15, x + 55) → 20
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'short',
    stem: '두 직선이 한 점에서 만날 때 생기는 한 각의 크기가 3x + 15 도이고 그 맞꼭지각의 크기가 x + 55 도이다. x 의 값을 구하시오.',
    answer: '20',
    solutionSteps: [
      '맞꼭지각의 크기는 서로 같으므로 3x + 15 = x + 55 이다.',
      'x 를 좌변으로, 15 를 우변으로 이항하면 2x = 40 이고 x = 20 이다.',
      '두 각의 합을 180 도로 놓아 4x + 70 = 180 으로 풀면 27.5 가 나온다. 맞꼭지각은 더해서 평각이 되는 각이 아니라 크기가 같은 각이다.',
    ],
    targetTimeSec: 70,
    skillTags: ['맞꼭지각', '방정식 활용'],
    verified: true,
  },
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '기본 도형에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '선분을 이등분하는 점을 그 선분의 중점이라고 한다.',
        fromConcept: '선분을 이등분하는 점을 그 선분의 중점이라고 한다.',
      },
      {
        text: '크기가 180도인 각을 평각이라고 한다.',
        fromConcept: '크기가 180도인 각을 평각이라고 한다.',
      },
      {
        text: '두 직선이 한 점에서 만날 때 서로 마주 보는 두 각을 맞꼭지각이라고 한다.',
        fromConcept: '두 직선이 한 점에서 만날 때 서로 마주 보는 두 각을 맞꼭지각이라고 한다.',
      },
      {
        text: '반직선 AB 와 반직선 BA 는 같은 도형이다.',
        rule: 'concept_confusion',
        explanation:
          '반직선은 시작점과 뻗어 나가는 방향이 모두 같아야 같은 도형이다. 반직선 AB 는 A 에서 출발하고 반직선 BA 는 B 에서 출발하므로 서로 다르다.',
      },
    ],
    answerIndex: 3,
    solutionSteps: [
      '직선 AB 와 직선 BA 는 같다. 헷갈리는 곳은 직선이 아니라 반직선이다.',
      '반직선은 시작점이 어디냐에 따라 완전히 다른 도형이 된다.',
    ],
    targetTimeSec: 60,
    skillTags: ['중점', '평각', '맞꼭지각', '반직선'],
    // 계산이 없는 정의 문항이라 SymPy가 풀 식이 없다. 관문은 규칙 4가 맡는다.
    truthBasis: 'concept',
  },

  /* ── I-2. 위치 관계와 평행선 ── */
  // 검증: Eq(3*x + 20 + 5*x + 40, 180) → 15
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'short',
    stem: '평행한 두 직선이 다른 한 직선과 만난다. 어떤 동위각의 크기가 3x + 20 도이고 그 각과 한 직선 위에서 이웃한 각의 크기가 5x + 40 도일 때 x 의 값을 구하시오.',
    answer: '15',
    solutionSteps: [
      '한 직선 위에서 이웃한 두 각의 크기의 합은 평각이므로 180 도다.',
      '(3x + 20) + (5x + 40) = 180 에서 8x + 60 = 180, 8x = 120, x = 15 이다.',
      '두 각을 같다고 놓고 3x + 20 = 5x + 40 으로 풀면 x = -10 이 되어 각의 크기가 음수가 된다. 이웃한 두 각은 크기가 같은 것이 아니라 합이 180 도다.',
    ],
    targetTimeSec: 80,
    skillTags: ['동위각', '평각', '방정식 활용'],
    verified: true,
  },
  // 검증: Eq(x, a + b), a=35, b=40 → 75
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'step',
    stem: '평행한 두 직선 l 과 m 사이에 점 P 가 있다. 점 P 에서 직선 l 로 그은 선이 직선 l 과 이루는 각이 35도이고, 점 P 에서 직선 m 으로 그은 선이 직선 m 과 이루는 각이 40도이다. 각 P 의 크기를 구하시오.',
    answer: '75',
    solutionSteps: [
      '1단계 — 점 P 를 지나면서 두 직선에 평행한 보조선을 긋는다.',
      '2단계 — 보조선과 직선 l 이 만드는 엇각은 35도, 보조선과 직선 m 이 만드는 엇각은 40도다.',
      '3단계 — 각 P 는 이 두 각으로 나누어지므로 35 + 40 = 75 도다.',
      '두 각의 차인 5도라고 답했다면 점 P 를 두 직선 사이가 아니라 바깥에 둔 그림으로 본 것이다. 보조선을 그으면 두 각이 각 P 안쪽에 나란히 들어간다.',
    ],
    targetTimeSec: 90,
    skillTags: ['평행선', '엇각', '보조선'],
    verified: true,
  },
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '두 직선의 위치 관계와 평행선에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '공간에서 두 직선이 만나지도 않고 평행하지도 않을 때 두 직선은 꼬인 위치에 있다고 한다.',
        fromConcept: '공간에서 두 직선이 만나지도 않고 평행하지도 않을 때 두 직선은 꼬인 위치에 있다고 한다.',
      },
      {
        text: '두 직선이 다른 한 직선과 만날 때 서로 같은 쪽에 있는 두 각을 동위각이라고 한다.',
        fromConcept: '두 직선이 다른 한 직선과 만날 때 서로 같은 쪽에 있는 두 각을 동위각이라고 한다.',
      },
      {
        text: '평행한 두 직선이 다른 한 직선과 만나면 엇각의 크기는 서로 같다.',
        fromConcept: '평행한 두 직선이 다른 한 직선과 만나면 엇각의 크기는 서로 같다.',
      },
      {
        text: '두 직선이 만나지 않으면 그 두 직선은 반드시 평행하다.',
        rule: 'scope_error',
        explanation:
          '평행은 한 평면 위에 있는 두 직선에 대해서만 쓰는 말이다. 공간에서는 만나지 않으면서 평행하지도 않은 꼬인 위치가 있다.',
      },
    ],
    answerIndex: 3,
    solutionSteps: [
      '평행은 "한 평면 위에서" 만나지 않는 경우다. 조건 하나가 통째로 빠지면 범위가 넓어진다.',
      '직육면체에서 밑면의 한 모서리와 옆면의 세로 모서리를 보면 만나지도 평행하지도 않다. 그것이 꼬인 위치다.',
    ],
    targetTimeSec: 70,
    skillTags: ['위치 관계', '꼬인 위치', '평행'],
    truthBasis: 'concept',
  },

  /* ── I-3. 작도와 삼각형의 합동 ── */
  // 검증: Eq(x, (a + b - 1) - (b - a + 1) + 1), a=5, b=8 → 9
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'short',
    stem: '세 변의 길이가 5 cm, 8 cm, x cm 인 삼각형이 있다. x 가 자연수일 때 x 가 될 수 있는 값은 모두 몇 개인지 구하시오.',
    answer: '9',
    solutionSteps: [
      'x 가 가장 긴 변인 경우를 본다. x < 5 + 8 이므로 x < 13 이다.',
      '8 cm 가 가장 긴 변인 경우도 본다. 8 < 5 + x 이므로 x > 3 이다.',
      '3 < x < 13 이므로 x 는 4 부터 12 까지이고 12 - 4 + 1 = 9 개다.',
      '13 - 3 = 10 이라고 세면 양 끝값을 잘못 다룬 것이다. 4 부터 12 까지의 자연수는 10 개가 아니라 9 개다.',
    ],
    targetTimeSec: 90,
    skillTags: ['삼각형의 결정조건', '변의 길이', '범위'],
    verified: true,
  },
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '삼각형의 작도와 합동에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '눈금 없는 자와 컴퍼스만을 사용하여 도형을 그리는 것을 작도라고 한다.',
        fromConcept: '눈금 없는 자와 컴퍼스만을 사용하여 도형을 그리는 것을 작도라고 한다.',
      },
      {
        text: '모양과 크기가 같아서 완전히 포개어지는 두 도형을 서로 합동이라고 한다.',
        fromConcept: '모양과 크기가 같아서 완전히 포개어지는 두 도형을 서로 합동이라고 한다.',
      },
      {
        text: '두 삼각형은 세 변의 길이가 각각 같으면 서로 합동이다.',
        fromConcept: '두 삼각형은 세 변의 길이가 각각 같으면 서로 합동이다.',
      },
      {
        text: '두 삼각형은 세 각의 크기가 각각 같으면 언제나 서로 합동이다.',
        rule: 'scope_error',
        explanation:
          '세 각이 같으면 모양만 같고 크기는 얼마든지 달라질 수 있다. 합동 조건에는 변의 길이가 반드시 하나 이상 들어간다.',
      },
    ],
    answerIndex: 3,
    solutionSteps: [
      '세 각이 60도씩인 정삼각형은 한 변이 1 cm 여도 되고 100 cm 여도 된다.',
      '각만으로는 크기가 정해지지 않는다. SSS, SAS, ASA 세 조건에는 모두 변이 들어 있다.',
    ],
    targetTimeSec: 70,
    skillTags: ['작도', '합동', '합동 조건'],
    truthBasis: 'concept',
  },

  /* ── II-1. 다각형 ── */
  // 검증: Eq(180*(n - 2), 1440) → 10
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'short',
    stem: '내각의 크기의 합이 1440도인 다각형은 몇 각형인지 구하시오.',
    answer: '10',
    solutionSteps: [
      'n각형의 내각의 크기의 합은 180 × (n - 2) 이므로 180 × (n - 2) = 1440 이다.',
      '양변을 180 으로 나누면 n - 2 = 8 이고 n = 10 이다.',
      '1440 ÷ 180 = 8 에서 멈추면 팔각형이라고 답하게 된다. 8 은 나누어진 삼각형의 개수이고 변의 개수는 여기에 2 를 더한 값이다.',
    ],
    targetTimeSec: 80,
    skillTags: ['다각형', '내각의 합'],
    verified: true,
  },
  // 검증: Eq(n*24, 360) → 15
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'short',
    stem: '한 외각의 크기가 24도인 정다각형은 몇 각형인지 구하시오.',
    answer: '15',
    solutionSteps: [
      '다각형의 외각의 크기의 합은 항상 360 도이고 정다각형은 모든 외각의 크기가 같다.',
      '360 ÷ 24 = 15 이므로 정십오각형이다.',
      '24 를 내각으로 잘못 보고 180 - 24 = 156 부터 시작하면 나누어떨어지지 않아 답이 막힌다. 외각의 합이 360 도라는 사실을 그대로 쓰는 것이 가장 짧다.',
    ],
    targetTimeSec: 70,
    skillTags: ['정다각형', '외각의 합'],
    verified: true,
  },
  // 검증: Eq(n*x, 180*(n - 2)), n=12 → 150
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '정십이각형의 한 내각의 크기로 옳은 것은?',
    choices: [
      { text: '150도' },
      {
        text: '30도',
        rule: 'concept_confusion',
        explanation: '30도는 한 내각이 아니라 한 외각의 크기다. 360 ÷ 12 로 구한 값이라 내각이 아니다.',
      },
      {
        text: '1800도',
        rule: 'scope_error',
        explanation: '1800도는 한 내각이 아니라 내각 전체의 합이다. 12 로 나누는 단계가 아직 남아 있다.',
      },
      {
        text: '144도',
        rule: 'numeric_distortion',
        explanation: '144도는 정십각형의 한 내각이다. n 자리에 12 가 아니라 10 을 넣은 값이다.',
      },
    ],
    answerIndex: 0,
    solutionSteps: [
      '정십이각형의 내각의 크기의 합은 180 × (12 - 2) = 1800 도다.',
      '정다각형은 모든 내각의 크기가 같으므로 1800 ÷ 12 = 150 도다.',
      '한 외각 30 도를 먼저 구한 다음 180 - 30 = 150 으로 확인할 수도 있다.',
    ],
    targetTimeSec: 70,
    skillTags: ['정다각형', '한 내각', '내각의 합'],
    verified: true,
  },

  /* ── II-2. 원과 부채꼴 ── */
  // 검증: Eq(x*pi, pi*r**2*t/360), r=6, t=120 → 12
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'short',
    stem: '반지름의 길이가 6 cm 이고 중심각의 크기가 120도인 부채꼴의 넓이가 a × (원주율) 제곱센티미터일 때, a 의 값을 구하시오.',
    answer: '12',
    solutionSteps: [
      '부채꼴의 넓이는 원의 넓이 중에서 중심각이 차지하는 만큼이다.',
      '원의 넓이는 6 × 6 × (원주율) = 36 × (원주율) 이고 120/360 = 1/3 이므로 12 × (원주율) 이다.',
      '반지름 6 을 두 번 곱하지 않고 한 번만 쓰면 2 가 나온다. 넓이를 구할 때는 반지름을 두 번 곱한다.',
    ],
    targetTimeSec: 80,
    skillTags: ['부채꼴', '넓이', '중심각'],
    verified: true,
  },
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '원과 부채꼴에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '원에서 두 반지름과 호로 둘러싸인 도형을 부채꼴이라고 한다.',
        fromConcept: '원에서 두 반지름과 호로 둘러싸인 도형을 부채꼴이라고 한다.',
      },
      {
        text: '부채꼴에서 두 반지름이 이루는 각을 그 부채꼴의 중심각이라고 한다.',
        fromConcept: '부채꼴에서 두 반지름이 이루는 각을 그 부채꼴의 중심각이라고 한다.',
      },
      {
        text: '한 원에서 부채꼴의 호의 길이는 중심각의 크기에 정비례한다.',
        fromConcept: '한 원에서 부채꼴의 호의 길이는 중심각의 크기에 정비례한다.',
      },
      {
        text: '한 원에서 현의 길이는 중심각의 크기에 정비례한다.',
        rule: 'partial_truth',
        explanation:
          '호의 길이와 넓이는 중심각에 정비례하지만 현은 아니다. 중심각을 2배로 해도 현의 길이는 2배가 되지 않는다.',
      },
    ],
    answerIndex: 3,
    solutionSteps: [
      '중심각이 180도가 되면 현은 지름이 되어 더 이상 길어질 수 없다.',
      '중심각을 2배로 하면 호와 넓이는 정확히 2배가 되지만 현은 2배보다 짧다. 정비례하는 것과 아닌 것을 나누어 외운다.',
    ],
    targetTimeSec: 70,
    skillTags: ['부채꼴', '중심각', '호와 현'],
    truthBasis: 'concept',
  },

  /* ── III-1. 다면체와 회전체 ── */
  // 검증: Eq(x, 2*n + 3*n), n=10 → 50
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'short',
    stem: '십각기둥의 꼭짓점의 개수와 모서리의 개수의 합을 구하시오.',
    answer: '50',
    solutionSteps: [
      '십각기둥의 꼭짓점은 두 밑면에 10 개씩 있으므로 20 개다.',
      '모서리는 두 밑면에 10 개씩 20 개, 옆면끼리 만나서 생기는 것이 10 개로 모두 30 개다.',
      '20 + 30 = 50 이다.',
      '면의 개수 12 까지 더해 62 라고 답했다면 묻지 않은 것을 더한 것이다. 발문이 무엇을 묻는지 마지막에 다시 읽는다.',
    ],
    targetTimeSec: 80,
    skillTags: ['각기둥', '꼭짓점', '모서리'],
    verified: true,
  },
  // 검증: Eq(x*pi, 2*pi*r**2 + 2*pi*r*h), r=3, h=5 → 48
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'short',
    stem: '밑면의 반지름의 길이가 3 cm 이고 높이가 5 cm 인 원기둥의 겉넓이가 a × (원주율) 제곱센티미터일 때, a 의 값을 구하시오.',
    answer: '48',
    solutionSteps: [
      '원기둥의 겉넓이는 두 밑넓이와 옆넓이를 모두 더한 값이다.',
      '밑넓이는 3 × 3 × (원주율) = 9 × (원주율) 이고 밑면이 두 개이므로 18 × (원주율) 이다.',
      '옆면을 펼치면 가로가 밑면의 둘레 6 × (원주율), 세로가 5 인 직사각형이므로 30 × (원주율) 이다.',
      '18 + 30 = 48 이다. 밑면을 하나만 세면 39 가 나온다 — 기둥의 밑면은 위아래로 두 개다.',
    ],
    targetTimeSec: 90,
    skillTags: ['원기둥', '겉넓이', '전개도'],
    verified: true,
  },
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '다면체와 회전체에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '다각형인 면으로만 둘러싸인 입체도형을 다면체라고 한다.',
        fromConcept: '다각형인 면으로만 둘러싸인 입체도형을 다면체라고 한다.',
      },
      {
        text: '밑면이 다각형이고 옆면이 모두 삼각형인 다면체를 각뿔이라고 한다.',
        fromConcept: '밑면이 다각형이고 옆면이 모두 삼각형인 다면체를 각뿔이라고 한다.',
      },
      {
        text: '한 직선을 축으로 하여 평면도형을 한 바퀴 돌릴 때 생기는 입체도형을 회전체라고 한다.',
        fromConcept: '한 직선을 축으로 하여 평면도형을 한 바퀴 돌릴 때 생기는 입체도형을 회전체라고 한다.',
      },
      {
        text: '원기둥은 면이 세 개이므로 삼면체이다.',
        rule: 'concept_confusion',
        explanation:
          '다면체는 다각형인 면으로만 둘러싸인 입체도형이다. 원기둥의 밑면은 원이고 원은 다각형이 아니므로 원기둥은 다면체가 아니다.',
      },
    ],
    answerIndex: 3,
    solutionSteps: [
      '면의 개수를 세기 전에 그 면이 다각형인지부터 본다.',
      '원기둥과 원뿔과 구는 다면체가 아니라 회전체로 분류된다.',
    ],
    targetTimeSec: 70,
    skillTags: ['다면체', '회전체', '각뿔'],
    truthBasis: 'concept',
  },

  /* ── IV-1. 자료의 정리와 해석 ── */
  // 검증: Eq(10*x, 15*2 + 25*5 + 35*3) → 26
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'short',
    stem: '어떤 도수분포표에서 계급값이 15, 25, 35 이고 각 계급의 도수가 차례로 2, 5, 3 이다. 이 자료의 평균을 구하시오.',
    answer: '26',
    solutionSteps: [
      '도수분포표에서 평균은 계급값과 도수를 곱해 모두 더한 값을 도수의 총합으로 나눈 값이다.',
      '15 × 2 + 25 × 5 + 35 × 3 = 30 + 125 + 105 = 260 이고 도수의 총합은 10 이다.',
      '260 ÷ 10 = 26 이다.',
      '계급값 15, 25, 35 만 더해 3 으로 나누면 25 가 나온다. 도수가 서로 다르면 계급값만 평균 낼 수 없다.',
    ],
    targetTimeSec: 90,
    skillTags: ['도수분포표', '평균', '계급값'],
    verified: true,
  },
  // 검증: Eq(100*x, n*p), n=40, p=15 → 6
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'short',
    stem: '전체 학생이 40명인 도수분포표에서 어떤 계급의 상대도수가 0.15 이다. 이 계급의 도수를 구하시오.',
    answer: '6',
    solutionSteps: [
      '상대도수는 그 계급의 도수를 도수의 총합으로 나눈 값이다.',
      '따라서 도수는 상대도수에 도수의 총합을 곱한 값이다. 0.15 × 40 = 6 명이다.',
      '40 ÷ 0.15 로 나누면 266 이 넘는 값이 나온다. 전체 학생 수보다 큰 도수는 나올 수 없으므로 곱하는 자리와 나누는 자리를 바꾼 것이다.',
    ],
    targetTimeSec: 70,
    skillTags: ['상대도수', '도수'],
    verified: true,
  },
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '자료의 정리와 해석에 대한 설명으로 옳지 않은 것은?',
    choices: [
      {
        text: '변량을 일정한 간격으로 나눈 구간을 계급이라고 한다.',
        fromConcept: '변량을 일정한 간격으로 나눈 구간을 계급이라고 한다.',
      },
      {
        text: '각 계급에 속하는 자료의 개수를 그 계급의 도수라고 한다.',
        fromConcept: '각 계급에 속하는 자료의 개수를 그 계급의 도수라고 한다.',
      },
      {
        text: '전체 도수에 대한 그 계급의 도수의 비율을 그 계급의 상대도수라고 한다.',
        fromConcept: '전체 도수에 대한 그 계급의 도수의 비율을 그 계급의 상대도수라고 한다.',
      },
      {
        text: '상대도수의 총합은 계급의 개수가 많아질수록 커진다.',
        rule: 'concept_confusion',
        explanation:
          '각 계급의 도수를 모두 더하면 도수의 총합이므로 상대도수를 모두 더하면 언제나 1 이다. 계급을 몇 개로 나누든 달라지지 않는다.',
      },
    ],
    answerIndex: 3,
    solutionSteps: [
      '상대도수를 모두 더하는 것은 도수의 총합을 도수의 총합으로 나누는 것과 같다.',
      '그래서 상대도수의 총합은 계급을 몇 개로 나누든 항상 1 이다.',
    ],
    targetTimeSec: 70,
    skillTags: ['계급', '도수', '상대도수'],
    truthBasis: 'concept',
  },

  /* ── 심화 ── */
  // 검증: Eq(x*pi, 2*pi*r*t/360), r=9, t=120 → 6
  {
    unitOrder: 5,
    difficulty: 'advanced',
    format: 'step',
    stem: '반지름의 길이가 9 cm 이고 중심각의 크기가 120도인 부채꼴의 둘레의 길이가 18 + a × (원주율) cm 이다. a 의 값을 구하시오.',
    answer: '6',
    solutionSteps: [
      '1단계 — 부채꼴의 둘레는 두 반지름의 길이와 호의 길이를 모두 더한 것이다.',
      '2단계 — 두 반지름의 길이의 합은 9 + 9 = 18 cm 다. 발문의 18 이 이것이다.',
      '3단계 — 호의 길이는 2 × 9 × (원주율) × 120/360 = 6 × (원주율) cm 이므로 a = 6 이다.',
      '두 반지름을 빼먹고 호의 길이만 구하면 둘레가 아니다. 반대로 원의 둘레 18 × (원주율) 를 그대로 쓰면 중심각을 반영하지 않은 것이다.',
    ],
    targetTimeSec: 130,
    skillTags: ['부채꼴', '둘레', '호의 길이'],
    verified: true,
  },
  // 검증: Eq(3*x*pi, pi*r**2*h), r=3, h=4 → 12
  {
    unitOrder: 6,
    difficulty: 'advanced',
    format: 'step',
    stem: '직각을 낀 두 변의 길이가 3 cm 와 4 cm 인 직각삼각형을 길이가 4 cm 인 변을 회전축으로 하여 한 바퀴 돌렸다. 이때 생기는 회전체의 부피가 a × (원주율) 세제곱센티미터일 때 a 의 값을 구하시오.',
    answer: '12',
    solutionSteps: [
      '1단계 — 직각삼각형을 직각을 낀 한 변을 축으로 돌리면 원뿔이 생긴다.',
      '2단계 — 회전축이 4 cm 인 변이므로 높이가 4 cm 이고 밑면의 반지름은 나머지 변인 3 cm 다.',
      '3단계 — 밑넓이 9 × (원주율) 에 높이 4 를 곱한 뒤 3 으로 나누면 12 × (원주율) 이다.',
      '3 으로 나누지 않으면 36 이 나온다. 그건 같은 밑면과 같은 높이를 가진 원기둥의 부피다.',
      '축을 3 cm 인 변으로 바꾸면 반지름 4, 높이 3 이 되어 답이 16 으로 달라진다. 어느 변을 축으로 했는지 반드시 확인한다.',
    ],
    targetTimeSec: 150,
    skillTags: ['회전체', '원뿔', '부피'],
    verified: true,
  },
  // 검증: Eq(9*x, 180*2) → 40 / Eq(n*40, 360) → 9
  {
    unitOrder: 4,
    difficulty: 'advanced',
    format: 'step',
    stem: '한 내각의 크기와 한 외각의 크기의 비가 7 대 2 인 정다각형은 몇 각형인지 구하시오.',
    answer: '9',
    solutionSteps: [
      '1단계 — 한 내각과 그 외각의 크기의 합은 180 도다.',
      '2단계 — 180 도를 7 대 2 로 나누면 한 외각의 크기는 180 × 2/9 = 40 도다.',
      '3단계 — 정다각형의 외각의 합은 360 도이므로 360 ÷ 40 = 9, 정구각형이다.',
      '내각 140 도를 먼저 구해 180 × (n - 2) = 140n 으로 풀어도 같은 9 가 나온다. 다만 외각으로 풀면 나눗셈 한 번으로 끝난다.',
      '180 을 7 과 2 로 그냥 나누어 90 도씩 두면 비를 쓰지 않은 것이다. 비는 9 등분해서 그중 몇 몫인지 세는 것이다.',
    ],
    targetTimeSec: 150,
    skillTags: ['정다각형', '내각과 외각', '비'],
    verified: true,
  },
  // 검증: Eq(x, 50*Rational(4, 10)) → 20 / Eq(5*x, 3*20) → 12
  {
    unitOrder: 7,
    difficulty: 'advanced',
    format: 'step',
    stem: '어떤 도수분포표에서 두 계급 A 와 B 의 도수의 비가 3 대 2 이고 두 계급의 상대도수의 합이 0.4 이다. 도수의 총합이 50 일 때 계급 A 의 도수를 구하시오.',
    answer: '12',
    solutionSteps: [
      '1단계 — 상대도수의 합이 0.4 이므로 두 계급의 도수의 합은 50 × 0.4 = 20 명이다.',
      '2단계 — 도수의 비가 3 대 2 이므로 20 명을 5 등분하면 한 몫이 4 명이다.',
      '3단계 — 계급 A 의 도수는 4 × 3 = 12 명이다.',
      '20 을 그대로 A 의 도수로 답하면 두 계급의 합을 답한 것이다. 비로 한 번 더 나누는 단계가 남아 있다.',
      '0.4 를 도수로 착각하면 답이 소수가 된다. 도수는 자료의 개수라 자연수다.',
    ],
    targetTimeSec: 150,
    skillTags: ['상대도수', '도수', '비'],
    verified: true,
  },
  // 검증: Eq(x, a**3 - a**2*h/3), a=6, h=6 → 144
  {
    unitOrder: 6,
    difficulty: 'advanced',
    format: 'step',
    stem: '한 모서리의 길이가 6 cm 인 정육면체의 부피와, 밑면이 한 변의 길이가 6 cm 인 정사각형이고 높이가 6 cm 인 사각뿔의 부피의 차를 구하시오.',
    answer: '144',
    solutionSteps: [
      '1단계 — 정육면체의 부피는 6 × 6 × 6 = 216 세제곱센티미터다.',
      '2단계 — 사각뿔의 부피는 밑넓이 36 에 높이 6 을 곱한 216 을 3 으로 나눈 72 세제곱센티미터다.',
      '3단계 — 216 - 72 = 144 세제곱센티미터다.',
      '뿔에서 3 으로 나누는 것을 빠뜨리면 216 - 216 = 0 이 되어 답이 사라진다. 밑면과 높이가 같은 뿔은 기둥의 3 분의 1 이다.',
    ],
    targetTimeSec: 140,
    skillTags: ['정육면체', '사각뿔', '부피'],
    verified: true,
  },
];

/* ─────────────────── 계산 문항 템플릿 ───────────────────
 *
 * 수학 기초는 용어 괄호넣기가 아니라 **계산 문제**다. `내각` 을 빈칸으로 뚫으면
 * 아이는 그 말을 외우고도 각을 하나도 못 구한다.
 *
 * 여기에 숫자를 적지 않는다. 범위(`params`)와 제약(`constraints`)만 적으면
 * SymPy 가 값을 뽑아 **직접 풀어서** 답과 풀이 단계를 만든다 (CLAUDE.md 규칙 3).
 * 통과하지 못한 템플릿은 `npm run build:math` 에서 걸러져 앱에 실리지 않는다.
 *
 * `constraints` 로 정수 답만 남긴다. 중1 기초에서 분수 답은 응용 이상이다.
 * 원주율이 들어가는 문항은 답이 `4*pi` 꼴로 떨어지도록 제약을 걸었다.
 *
 * `solutionTemplate` 은 답이 아니라 **과정**이다. 한 줄에 한 단계씩 적는다.
 * 답만 주면 아이는 왜 그렇게 되는지 모른다.
 *
 * 뽑힌 값에 따라 거짓이 되는 문장을 쓰지 않는다. 모든 샘플에서 참이어야 한다.
 *
 * 조사에 주의한다. 숫자 뒤에 은/는·이/가·을/를·와/과·으로 를 붙이면 값에 따라
 * `3 를`, `7 과` 같은 틀린 조사가 나온다. 값이 들어가는 자리 뒤에는 조사를
 * 두지 않거나 형태가 변하지 않는 `에`, `도`, `부터`, `의` 만 쓴다.
 *
 * 이 리터럴은 scripts/build-math-items.mjs 가 정규식으로 읽는다. 이름(`TEMPLATES`)과
 * 형태를 바꾸지 말 것. 값은 리터럴만 쓰고 변수·계산식을 넣지 않는다.
 */

const TEMPLATES: MathTemplate[] = [
  /* ── I-1. 점, 선, 면, 각 ── */
  {
    id: 'midpoint_basic',
    unitOrder: 1,
    pattern: '길이가 {a} cm 인 선분 AB 의 중점을 M 이라고 할 때 선분 AM 의 길이를 구하시오.',
    expression: 'Eq(2*x, a)',
    solveFor: 'x',
    params: { a: { range: [10, 60] } },
    constraints: ['Mod(a, 2) == 0'],
    difficulty: 'basic',
    solutionTemplate: [
      '중점은 선분을 이등분하는 점이다.',
      '선분 AM 의 길이와 선분 MB 의 길이는 서로 같다.',
      '선분 AB 의 길이를 2 로 나눈다.',
      '선분 AM 의 길이는 {answer} cm 이다.',
    ],
  },
  {
    id: 'straight_angle_basic',
    unitOrder: 1,
    pattern: '한 직선 위에서 서로 이웃한 두 각 중 한 각의 크기가 {a} 도일 때 나머지 한 각의 크기를 구하시오.',
    expression: 'Eq(x + a, 180)',
    solveFor: 'x',
    params: { a: { range: [15, 165] } },
    difficulty: 'basic',
    solutionTemplate: [
      '한 직선 위에서 서로 이웃한 두 각의 크기의 합은 평각이므로 180 도이다.',
      '나머지 한 각의 크기를 x 도라고 하면 x 와 {a} 의 합이 180 이다.',
      '180 에서 {a} 만큼을 뺀다.',
      '나머지 한 각의 크기는 {answer} 도이다.',
    ],
  },
  {
    id: 'angle_split_applied',
    unitOrder: 1,
    pattern: '한 직선 위의 한 점에서 그은 두 반직선이 세 각을 만든다. 세 각의 크기가 차례로 x 도, 2x 도, {a} 도일 때 x 의 값을 구하시오.',
    expression: 'Eq(x + 2*x + a, 180)',
    solveFor: 'x',
    params: { a: { range: [21, 150] } },
    constraints: ['Mod(180 - a, 3) == 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '세 각을 모두 더하면 평각이므로 180 도이다.',
      'x 와 2x 를 더하면 3x 이다.',
      '180 에서 {a} 만큼을 뺀 값이 3x 이다.',
      '양변을 3 으로 나눈다.',
      'x 의 값은 {answer} 이다.',
      '세 각의 합을 360 도로 두면 한 바퀴가 되어 버린다. 평각은 반 바퀴다.',
    ],
  },

  /* ── I-2. 위치 관계와 평행선 ── */
  {
    id: 'parallel_angle_basic',
    unitOrder: 2,
    pattern: '평행한 두 직선이 다른 한 직선과 만난다. 한 각의 크기가 {a} 도일 때 그 각의 엇각과 한 직선 위에서 이웃한 각의 크기를 구하시오.',
    expression: 'Eq(x + a, 180)',
    solveFor: 'x',
    params: { a: { range: [20, 160] } },
    difficulty: 'basic',
    solutionTemplate: [
      '평행한 두 직선이 다른 한 직선과 만나면 엇각의 크기는 서로 같다.',
      '따라서 엇각의 크기도 {a} 도이다.',
      '한 직선 위에서 이웃한 두 각의 크기의 합은 180 도이므로 180 에서 {a} 만큼을 뺀다.',
      '구하는 각의 크기는 {answer} 도이다.',
    ],
  },
  {
    id: 'parallel_bend_applied',
    unitOrder: 2,
    pattern: '평행한 두 직선 사이에 꺾인 점 P 가 있다. 점 P 에서 생긴 각의 크기가 {c} 도이고 위쪽 직선과 이루는 엇각의 크기가 {a} 도일 때 아래쪽 직선과 이루는 엇각의 크기를 구하시오.',
    expression: 'Eq(a + x, c)',
    solveFor: 'x',
    params: { c: { range: [100, 170] }, a: { range: [20, 80] } },
    constraints: ['c - a > 20'],
    difficulty: 'applied',
    solutionTemplate: [
      '점 P 를 지나면서 두 직선에 평행한 보조선을 긋는다.',
      '점 P 의 각은 보조선에 의해 두 개의 엇각으로 나누어진다.',
      '{c} 에서 {a} 만큼을 뺀다.',
      '아래쪽 엇각의 크기는 {answer} 도이다.',
      '{c} 에 {a} 만큼을 더하면 점 P 의 각보다 커져 버린다. 여기서는 더하는 것이 아니라 빼는 것이다.',
    ],
  },

  /* ── I-3. 작도와 삼각형의 합동 ── */
  {
    id: 'congruent_perimeter_basic',
    unitOrder: 3,
    pattern: '세 변의 길이가 {a} cm, {b} cm, {c} cm 인 삼각형과 합동인 삼각형의 둘레의 길이를 구하시오.',
    expression: 'Eq(x, a + b + c)',
    solveFor: 'x',
    params: { a: { range: [3, 12] }, b: { range: [4, 15] }, c: { range: [5, 20] } },
    constraints: ['a + b > c', 'a + c > b', 'b + c > a'],
    difficulty: 'basic',
    solutionTemplate: [
      '합동인 두 도형에서 대응변의 길이는 서로 같다.',
      '세 변이 각각 같으므로 둘레의 길이도 서로 같다.',
      '세 변의 길이를 모두 더한다.',
      '둘레의 길이는 {answer} cm 이다.',
    ],
  },
  {
    id: 'triangle_side_applied',
    unitOrder: 3,
    pattern: '두 변의 길이가 {a} cm, {b} cm 인 삼각형에서 나머지 한 변의 길이가 자연수일 때 그 길이가 될 수 있는 가장 큰 값을 구하시오.',
    expression: 'Eq(x + 1, a + b)',
    solveFor: 'x',
    params: { a: { range: [4, 15] }, b: { range: [4, 15] } },
    difficulty: 'applied',
    solutionTemplate: [
      '삼각형은 가장 긴 변의 길이가 나머지 두 변의 길이의 합보다 짧을 때에만 만들어진다.',
      '나머지 한 변의 길이는 주어진 두 변의 길이의 합보다 작아야 한다.',
      '그 합보다 1 만큼 작은 자연수가 가장 크다.',
      '가장 큰 값은 {answer} cm 이다.',
      '합과 똑같은 값을 답하면 삼각형이 만들어지지 않고 세 점이 한 직선 위에 놓인다.',
    ],
  },

  /* ── II-1. 다각형 ── */
  {
    id: 'polygon_interior_basic',
    unitOrder: 4,
    pattern: '{n}각형의 내각의 크기의 합은 몇 도인지 구하시오.',
    expression: 'Eq(x, 180*(n - 2))',
    solveFor: 'x',
    params: { n: { range: [3, 12] } },
    difficulty: 'basic',
    solutionTemplate: [
      '한 꼭짓점에서 대각선을 모두 그으면 다각형이 삼각형으로 나누어진다.',
      '나누어지는 삼각형의 개수는 {n} 에서 2 를 뺀 값이다.',
      '삼각형 한 개의 내각의 크기의 합은 180 도이다.',
      '내각의 크기의 합은 {answer} 도이다.',
    ],
  },
  {
    id: 'polygon_diagonal_basic',
    unitOrder: 4,
    pattern: '{n}각형의 대각선의 총 개수를 구하시오.',
    expression: 'Eq(2*x, n*(n - 3))',
    solveFor: 'x',
    params: { n: { range: [5, 12] } },
    difficulty: 'basic',
    solutionTemplate: [
      '한 꼭짓점에서는 자기 자신과 이웃한 두 꼭짓점에 대각선을 그을 수 없다.',
      '한 꼭짓점에서 그을 수 있는 대각선의 개수는 {n} 에서 3 을 뺀 값이다.',
      '꼭짓점이 {n} 개이므로 그만큼 곱하면 같은 대각선을 두 번씩 센 셈이 된다.',
      '2 로 나누면 {answer} 개이다.',
    ],
  },
  {
    id: 'regular_interior_applied',
    unitOrder: 4,
    pattern: '정{n}각형의 한 내각의 크기를 구하시오.',
    expression: 'Eq(n*x, 180*(n - 2))',
    solveFor: 'x',
    params: { n: { range: [3, 12] } },
    constraints: ['Mod(180*(n - 2), n) == 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '정다각형은 모든 내각의 크기가 서로 같다.',
      '먼저 {n}각형의 내각의 크기의 합을 구한다.',
      '180 도에 {n} 에서 2 를 뺀 값을 곱한다.',
      '그 합을 {n} 등분한다.',
      '한 내각의 크기는 {answer} 도이다.',
    ],
  },
  {
    id: 'regular_exterior_applied',
    unitOrder: 4,
    pattern: '정{n}각형의 한 외각의 크기를 구하시오.',
    expression: 'Eq(n*x, 360)',
    solveFor: 'x',
    params: { n: { range: [3, 12] } },
    constraints: ['Mod(360, n) == 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '다각형의 외각의 크기의 합은 변의 개수와 상관없이 항상 360 도이다.',
      '정다각형은 모든 외각의 크기가 서로 같다.',
      '360 도를 {n} 등분한다.',
      '한 외각의 크기는 {answer} 도이다.',
      '내각의 합 공식을 여기에 쓰면 안 된다. 외각의 합은 변의 개수와 관계없이 360 도로 고정이다.',
    ],
  },
  {
    id: 'polygon_ratio_advanced',
    unitOrder: 4,
    pattern: '한 내각의 크기와 한 외각의 크기의 비가 {a} 대 1 인 정다각형은 몇 각형인지 구하시오.',
    expression: 'Eq(180*x, 360*(a + 1))',
    solveFor: 'x',
    params: { a: { range: [2, 9] } },
    difficulty: 'advanced',
    solutionTemplate: [
      '한 내각과 그 외각의 크기의 합은 180 도이다.',
      '비가 {a} 대 1 이므로 180 도를 {a} 에 1 을 더한 수만큼으로 나눈 것이 한 외각의 크기이다.',
      '정다각형의 한 외각의 크기는 360 도를 변의 개수로 나눈 값이다.',
      '변의 개수는 {answer} 이다.',
      '내각과 외각을 바꾸어 놓으면 변의 개수가 전혀 다르게 나온다. 비에서 큰 쪽이 내각이다.',
    ],
  },

  /* ── II-2. 원과 부채꼴 ── */
  {
    id: 'arc_length_basic',
    unitOrder: 5,
    pattern: '반지름의 길이가 {r} cm 인 원을 중심각의 크기가 같도록 {m} 등분하여 부채꼴을 만들었다. 이 부채꼴의 호의 길이를 구하시오. 원주율은 pi 로 나타내시오.',
    expression: 'Eq(m*x, 2*pi*r)',
    solveFor: 'x',
    params: { r: { range: [3, 12] }, m: { range: [2, 12] } },
    constraints: ['Mod(360, m) == 0', 'Mod(2*r, m) == 0'],
    difficulty: 'basic',
    solutionTemplate: [
      '원의 둘레의 길이는 반지름의 길이에 2 를 곱한 뒤 원주율을 곱한 값이다.',
      '먼저 원 전체의 둘레의 길이를 구한다.',
      '원을 {m} 등분하였으므로 호의 길이도 {m} 등분된다.',
      '호의 길이는 {answer} cm 이다.',
    ],
  },
  {
    id: 'sector_area_applied',
    unitOrder: 5,
    pattern: '반지름의 길이가 {r} cm 이고 호의 길이가 {l} × pi cm 인 부채꼴의 넓이를 구하시오. 원주율은 pi 로 나타내시오.',
    expression: 'Eq(2*x, r*l*pi)',
    solveFor: 'x',
    params: { r: { range: [3, 12] }, l: { range: [2, 20] } },
    constraints: ['Mod(r*l, 2) == 0', 'l < 2*r'],
    difficulty: 'applied',
    solutionTemplate: [
      '부채꼴의 넓이는 반지름의 길이와 호의 길이를 곱한 값의 절반이다.',
      '반지름 {r} 에 호의 길이를 곱한다.',
      '그 값을 2 로 나눈다.',
      '부채꼴의 넓이는 {answer} 제곱센티미터이다.',
      '중심각을 몰라도 반지름과 호의 길이만 있으면 넓이를 구할 수 있다.',
    ],
  },
  {
    id: 'sector_angle_applied',
    unitOrder: 5,
    pattern: '반지름의 길이가 {r} cm 인 부채꼴의 호의 길이가 {l} × pi cm 이다. 이 부채꼴의 중심각의 크기를 구하시오.',
    expression: 'Eq(2*pi*r*x/360, l*pi)',
    solveFor: 'x',
    params: { r: { range: [3, 12] }, l: { range: [1, 20] } },
    constraints: ['l < 2*r', 'Mod(180*l, r) == 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '한 원에서 부채꼴의 호의 길이는 중심각의 크기에 정비례한다.',
      '먼저 반지름 {r} 인 원의 둘레의 길이를 구한다.',
      '호의 길이가 원의 둘레에서 차지하는 비율을 구한다.',
      '360 도에 그 비율을 곱한다.',
      '중심각의 크기는 {answer} 도이다.',
    ],
  },
  {
    id: 'sector_perimeter_advanced',
    unitOrder: 5,
    pattern: '반지름의 길이가 {r} cm 인 원을 중심각의 크기가 같도록 {m} 등분하여 만든 부채꼴의 둘레의 길이를 구하시오. 원주율은 pi 로 나타내시오.',
    expression: 'Eq(m*x, 2*m*r + 2*pi*r)',
    solveFor: 'x',
    params: { r: { range: [3, 12] }, m: { range: [2, 12] } },
    constraints: ['Mod(360, m) == 0', 'Mod(2*r, m) == 0'],
    difficulty: 'advanced',
    solutionTemplate: [
      '부채꼴의 둘레는 두 반지름의 길이와 호의 길이를 모두 더한 것이다.',
      '두 반지름의 길이의 합은 반지름 {r} 에 2 를 곱한 값이다.',
      '호의 길이는 원의 둘레를 {m} 등분한 값이다.',
      '두 값을 더한다.',
      '둘레의 길이는 {answer} cm 이다.',
      '반지름 두 개를 빼먹고 호의 길이만 답하면 둘레가 아니다.',
    ],
  },

  /* ── III-1. 다면체와 회전체 ── */
  {
    id: 'prism_edge_basic',
    unitOrder: 6,
    pattern: '{n}각기둥의 모서리의 개수를 구하시오.',
    expression: 'Eq(x, 3*n)',
    solveFor: 'x',
    params: { n: { range: [3, 12] } },
    difficulty: 'basic',
    solutionTemplate: [
      '각기둥에는 서로 평행하고 합동인 두 밑면이 있다.',
      '밑면 하나에 모서리가 {n} 개씩 있으므로 두 밑면의 모서리는 그 두 배이다.',
      '옆면끼리 만나서 생기는 모서리가 {n} 개 더 있다.',
      '모서리의 개수는 {answer} 개이다.',
    ],
  },
  {
    id: 'pyramid_face_basic',
    unitOrder: 6,
    pattern: '{n}각뿔의 면의 개수를 구하시오.',
    expression: 'Eq(x, n + 1)',
    solveFor: 'x',
    params: { n: { range: [3, 12] } },
    difficulty: 'basic',
    solutionTemplate: [
      '각뿔의 밑면은 1 개이다.',
      '옆면은 밑면의 변의 개수와 같은 {n} 개이다.',
      '밑면과 옆면을 더한다.',
      '면의 개수는 {answer} 개이다.',
    ],
  },
  {
    id: 'cuboid_surface_applied',
    unitOrder: 6,
    pattern: '가로의 길이가 {a} cm, 세로의 길이가 {b} cm, 높이가 {c} cm 인 직육면체의 겉넓이를 구하시오.',
    expression: 'Eq(x, 2*a*b + 2*b*c + 2*a*c)',
    solveFor: 'x',
    params: { a: { range: [2, 9] }, b: { range: [2, 9] }, c: { range: [2, 9] } },
    difficulty: 'applied',
    solutionTemplate: [
      '직육면체의 겉넓이는 여섯 면의 넓이를 모두 더한 값이다.',
      '마주 보는 면끼리 넓이가 같으므로 서로 다른 세 면의 넓이를 먼저 구한다.',
      '세 면의 넓이를 더한 값에 2 를 곱한다.',
      '겉넓이는 {answer} 제곱센티미터이다.',
      '세 면만 더하고 2 를 곱하지 않으면 겉넓이의 절반이 된다.',
    ],
  },
  {
    id: 'cylinder_volume_applied',
    unitOrder: 6,
    pattern: '밑면의 반지름의 길이가 {r} cm 이고 높이가 {h} cm 인 원기둥의 부피를 구하시오. 원주율은 pi 로 나타내시오.',
    expression: 'Eq(x, pi*r**2*h)',
    solveFor: 'x',
    params: { r: { range: [2, 9] }, h: { range: [2, 12] } },
    difficulty: 'applied',
    solutionTemplate: [
      '기둥의 부피는 밑넓이에 높이를 곱한 값이다.',
      '밑면은 반지름의 길이가 {r} cm 인 원이다.',
      '원의 넓이는 반지름의 길이를 두 번 곱한 뒤 원주율을 곱한 값이다.',
      '밑넓이에 높이를 곱한다.',
      '부피는 {answer} 세제곱센티미터이다.',
    ],
  },
  {
    id: 'sphere_surface_applied',
    unitOrder: 6,
    pattern: '반지름의 길이가 {r} cm 인 구의 겉넓이를 구하시오. 원주율은 pi 로 나타내시오.',
    expression: 'Eq(x, 4*pi*r**2)',
    solveFor: 'x',
    params: { r: { range: [1, 10] } },
    difficulty: 'applied',
    solutionTemplate: [
      '구의 겉넓이는 반지름의 길이를 두 번 곱한 값에 4 와 원주율을 곱한 값이다.',
      '반지름의 길이를 두 번 곱한다.',
      '그 값에 4 를 곱하고 원주율을 곱한다.',
      '겉넓이는 {answer} 제곱센티미터이다.',
    ],
  },
  {
    id: 'pyramid_volume_advanced',
    unitOrder: 6,
    pattern: '밑면이 한 변의 길이가 {a} cm 인 정사각형이고 높이가 {h} cm 인 사각뿔의 부피를 구하시오.',
    expression: 'Eq(3*x, a**2*h)',
    solveFor: 'x',
    params: { a: { range: [2, 10] }, h: { range: [3, 15] } },
    constraints: ['Mod(a*a*h, 3) == 0'],
    difficulty: 'advanced',
    solutionTemplate: [
      '뿔의 부피는 밑넓이와 높이를 곱한 값의 3 분의 1 이다.',
      '밑넓이는 한 변의 길이를 두 번 곱한 값이다.',
      '밑넓이에 높이를 곱한다.',
      '그 값을 3 으로 나눈다.',
      '부피는 {answer} 세제곱센티미터이다.',
      '3 으로 나누는 것을 빠뜨리면 같은 밑면과 높이를 가진 기둥의 부피가 된다.',
    ],
  },

  /* ── IV-1. 자료의 정리와 해석 ── */
  {
    id: 'frequency_missing_basic',
    unitOrder: 7,
    pattern: '어떤 도수분포표에서 도수의 총합이 {n} 명이고 세 계급의 도수가 차례로 {a} 명, {b} 명, {c} 명이다. 나머지 한 계급의 도수를 구하시오.',
    expression: 'Eq(a + b + c + x, n)',
    solveFor: 'x',
    params: {
      n: { range: [20, 40] },
      a: { range: [3, 10] },
      b: { range: [3, 10] },
      c: { range: [3, 10] },
    },
    constraints: ['n - a - b - c > 0'],
    difficulty: 'basic',
    solutionTemplate: [
      '도수분포표에서 각 계급의 도수를 모두 더하면 도수의 총합이 된다.',
      '주어진 세 계급의 도수를 먼저 더한다.',
      '도수의 총합 {n} 에서 그 값을 뺀다.',
      '나머지 한 계급의 도수는 {answer} 명이다.',
    ],
  },
  {
    id: 'mean_basic',
    unitOrder: 7,
    pattern: '변량이 {a}, {b}, {c}, {d}, {e} 인 자료의 평균을 구하시오.',
    expression: 'Eq(5*x, a + b + c + d + e)',
    solveFor: 'x',
    params: {
      a: { range: [1, 20] },
      b: { range: [1, 20] },
      c: { range: [1, 20] },
      d: { range: [1, 20] },
      e: { range: [1, 20] },
    },
    constraints: ['Mod(a + b + c + d + e, 5) == 0'],
    difficulty: 'basic',
    solutionTemplate: [
      '평균은 변량의 총합을 변량의 개수로 나눈 값이다.',
      '다섯 개의 변량을 모두 더한다.',
      '그 합을 5 로 나눈다.',
      '평균은 {answer} 이다.',
    ],
  },
  {
    id: 'relative_percent_applied',
    unitOrder: 7,
    pattern: '도수의 총합이 {n} 명이고 어떤 계급의 도수가 {f} 명이다. 이 계급의 상대도수를 백분율로 나타내면 몇 퍼센트인지 구하시오.',
    expression: 'Eq(n*x, 100*f)',
    solveFor: 'x',
    params: { n: { range: [20, 50] }, f: { range: [2, 40] } },
    constraints: ['f < n', 'Mod(100*f, n) == 0'],
    difficulty: 'applied',
    solutionTemplate: [
      '상대도수는 그 계급의 도수를 도수의 총합으로 나눈 값이다.',
      '그 계급의 도수를 도수의 총합으로 나눈다.',
      '나온 값에 100 을 곱하면 백분율이 된다.',
      '백분율로 나타내면 {answer} 퍼센트이다.',
      '도수의 총합을 도수로 나누면 자리가 뒤집혀 100 퍼센트가 넘는 값이 나온다.',
    ],
  },
  {
    id: 'total_from_percent_applied',
    unitOrder: 7,
    pattern: '어떤 계급의 도수가 {f} 명이고 이 계급의 상대도수를 백분율로 나타내면 {p} 퍼센트이다. 도수의 총합을 구하시오.',
    expression: 'Eq(p*x, 100*f)',
    solveFor: 'x',
    params: { f: { range: [2, 20] }, p: { range: [4, 50] } },
    constraints: ['Mod(100*f, p) == 0', '100*f <= 50*p', '100*f >= 10*p'],
    difficulty: 'applied',
    solutionTemplate: [
      '상대도수는 그 계급의 도수를 도수의 총합으로 나눈 값이다.',
      '백분율을 100 으로 나누면 상대도수가 된다.',
      '그 계급의 도수를 상대도수로 나누면 도수의 총합이 나온다.',
      '도수의 총합은 {answer} 명이다.',
      '도수에 상대도수를 곱하면 전체보다 작은 값이 나온다. 나누는 자리와 곱하는 자리를 바꾸지 않는다.',
    ],
  },
  {
    id: 'mean_missing_advanced',
    unitOrder: 7,
    pattern: '변량이 {a}, {b}, {c}, {d} 인 자료에 변량 하나를 더 넣었더니 다섯 변량의 평균이 {m} 이다. 새로 넣은 변량을 구하시오.',
    expression: 'Eq(a + b + c + d + x, 5*m)',
    solveFor: 'x',
    params: {
      a: { range: [1, 20] },
      b: { range: [1, 20] },
      c: { range: [1, 20] },
      d: { range: [1, 20] },
      m: { range: [5, 20] },
    },
    constraints: ['5*m - a - b - c - d > 0', '5*m - a - b - c - d <= 20'],
    difficulty: 'advanced',
    solutionTemplate: [
      '평균에 변량의 개수를 곱하면 변량의 총합이 나온다.',
      '변량이 다섯 개이므로 총합은 평균 {m} 에 5 를 곱한 값이다.',
      '그 총합에서 원래 네 변량의 합을 뺀다.',
      '새로 넣은 변량은 {answer} 이다.',
      '네 변량의 평균과 다섯 변량의 평균을 바로 비교하면 안 된다. 나누기 전의 총합으로 되돌려 놓고 계산한다.',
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
