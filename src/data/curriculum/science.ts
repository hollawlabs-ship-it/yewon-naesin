/**
 * 교육과정 — 과학 (중1)
 *
 * 담당: 과학 담당 선생님 (교무부). 이 파일의 소유자는 한 명이다.
 *
 * ⚠ 여기 있는 문장과 문항은 **직접 작성한 것**이다. 교과서나 기출을 복제하지 않았다.
 *   표준 교육과정이 다루는 개념(지권의 구조, 보일 법칙 …)은 저작물이 아니라 사실이고,
 *   발문·선택지·수치는 전부 새로 썼다 (CLAUDE.md 규칙 2, SPEC 4의 "변형" 정신).
 *
 * ⚠ 앱 코드는 여전히 어디서도 크롤링하지 않는다 (규칙 1).
 *   이 파일은 정적 데이터이고, 사용자가 찍어 올린 자료가 여기에 더해진다.
 *
 * ⚠ standard_code 는 자리표시자다. NCIC에서 실제 코드를 받아 교체할 것.
 *   교체 전까지 숙달도·출제확률은 단원 단위로만 의미가 있다.
 */
import type { AuthoredItem, CurriculumUnit, SubjectCurriculum } from './types';

/* ─────────────────── 단원과 개념 ─────────────────── */

const UNITS: CurriculumUnit[] = [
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

/* ─────────────────── 응용·심화 문항 ─────────────────── */

const AUTHORED: AuthoredItem[] = [
  /* ── I-1. 지구계와 지권의 층상 구조 ── */
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '지권의 층상 구조에 대한 설명으로 옳지 않은 것은?',
    choices: [
      { text: '맨틀은 지권 전체 부피의 가장 큰 부분을 차지한다.', fromConcept: '지권은 지각, 맨틀, 외핵, 내핵의 네 층으로 구분되며 맨틀이 전체 부피의 약 80퍼센트를 차지한다.' },
      { text: '외핵은 액체 상태이다.', fromConcept: '외핵은 액체 상태이고 내핵은 고체 상태이다.' },
      { text: '지권은 지각, 맨틀, 외핵, 내핵의 네 층으로 나뉜다.', fromConcept: '지권은 지각, 맨틀, 외핵, 내핵의 네 층으로 구분되며 맨틀이 전체 부피의 약 80퍼센트를 차지한다.' },
      { text: '내핵은 액체 상태여서 외핵보다 무르다.', rule: 'concept_confusion' },
    ],
    answerIndex: 3,
    solutionSteps: ['내핵은 고체, 외핵이 액체다. 두 층의 상태를 서로 바꿔 놓은 진술이다.'],
    targetTimeSec: 55,
    skillTags: ['지권', '층상 구조'],
  },
  {
    unitOrder: 1,
    difficulty: 'applied',
    format: 'short',
    stem: '지구계를 이루는 다섯 권역 중, 대기가 분포하는 영역을 무엇이라고 하는가?',
    answer: '기권',
    solutionSteps: ['지구계 = 지권 · 수권 · 기권 · 생물권 · 외권', '대기 = 기권'],
    targetTimeSec: 35,
    skillTags: ['지구계'],
  },
  {
    unitOrder: 1,
    difficulty: 'advanced',
    format: 'step',
    stem: '지진파가 지권을 통과할 때 속도가 갑자기 달라지는 깊이가 관측된다. 이 관측만으로 지권이 여러 층으로 나뉜다고 판단할 수 있는 이유를 서술하시오.',
    answer: '물질의 상태나 성분이 달라지면 지진파의 속도가 달라지므로, 속도가 급변하는 깊이를 경계로 서로 다른 층이 존재한다고 볼 수 있다.',
    solutionSteps: [
      '지진파의 속도는 통과하는 물질의 성질에 따라 달라진다.',
      '따라서 속도가 갑자기 변하는 깊이는 물질이 바뀌는 경계다.',
      '그 경계를 기준으로 지각 · 맨틀 · 외핵 · 내핵을 구분한다.',
    ],
    targetTimeSec: 110,
    skillTags: ['지권', '지진파', '서술형'],
  },

  /* ── I-2. 암석과 광물 ── */
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '어떤 암석을 관찰했더니 층리가 보이고 조개 화석이 들어 있었다. 이 암석에 대한 설명으로 옳은 것은?',
    choices: [
      { text: '퇴적물이 굳어져 만들어진 암석이다.', fromConcept: '퇴적물이 굳어져 만들어진 암석을 퇴적암이라고 하며, 층리와 화석이 나타나는 것이 특징이다.' },
      { text: '마그마가 식어서 굳어진 암석이다.', rule: 'concept_confusion' },
      { text: '높은 열과 압력을 받아 성질이 변한 암석이다.', rule: 'concept_confusion' },
      { text: '모든 암석에서 층리와 화석이 함께 나타난다.', rule: 'scope_error' },
    ],
    answerIndex: 0,
    solutionSteps: ['층리와 화석은 퇴적암의 특징이다.', '화성암과 변성암에서는 층리가 나타나지 않는다.'],
    targetTimeSec: 55,
    skillTags: ['퇴적암', '층리', '화석'],
  },
  {
    unitOrder: 2,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '같은 마그마에서 만들어졌지만 결정의 크기가 서로 다른 두 화성암 A, B가 있다. A의 결정이 더 크다면 알 수 있는 것은?',
    choices: [
      { text: 'A가 B보다 천천히 식었다.', fromConcept: '화성암은 마그마가 식는 속도에 따라 결정의 크기가 달라지며, 천천히 식으면 결정이 크게 자란다.' },
      { text: 'A가 B보다 빠르게 식었다.', rule: 'causal_reversal' },
      { text: 'A가 B보다 나중에 만들어졌다.', rule: 'partial_truth' },
      { text: '식는 속도는 결정 크기와 관계가 없다.', rule: 'causal_reversal' },
    ],
    answerIndex: 0,
    solutionSteps: ['천천히 식을수록 결정이 자랄 시간이 길어진다.', '결정이 크다 → 천천히 식었다.'],
    targetTimeSec: 60,
    skillTags: ['화성암', '냉각 속도'],
  },
  {
    unitOrder: 2,
    difficulty: 'advanced',
    format: 'step',
    stem: '같은 지역에서 화성암과 그 주변의 변성암이 함께 발견되었다. 두 암석의 생성 순서를 어떻게 판단할 수 있는지, 변성암이 만들어지는 조건과 연결해 서술하시오.',
    answer: '변성암은 열과 압력을 받아 성질이 변한 암석이므로, 마그마가 뚫고 들어와 주변 암석을 변성시켰다면 화성암이 나중에 만들어진 것이다.',
    solutionSteps: [
      '변성암은 기존 암석이 높은 열과 압력을 받아 만들어진다.',
      '마그마는 주변 암석에 열을 공급하는 열원이 된다.',
      '따라서 주변이 변성되어 있다면 마그마(→화성암)가 나중에 들어온 것이다.',
    ],
    targetTimeSec: 120,
    skillTags: ['변성암', '화성암', '생성 순서', '서술형'],
  },

  /* ── I-3. 풍화와 토양 ── */
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '겨울에 기온이 자주 0℃ 아래로 내려가는 지역에서 암석이 잘게 부서지는 현상이 활발한 이유로 옳은 것은?',
    choices: [
      { text: '틈에 스며든 물이 얼면서 부피가 커져 암석을 밀어내기 때문이다.', fromConcept: '기온이 낮은 지역에서는 물이 얼면서 부피가 커지기 때문에 암석이 부서지는 물리적 풍화가 활발하다.' },
      { text: '물이 얼면서 부피가 줄어들어 암석이 수축하기 때문이다.', rule: 'causal_reversal' },
      { text: '기온이 낮으면 화학 반응이 빨라지기 때문이다.', rule: 'causal_reversal' },
      { text: '모든 지역에서 물리적 풍화가 같은 속도로 일어나기 때문이다.', rule: 'scope_error' },
    ],
    answerIndex: 0,
    solutionSteps: ['물은 얼 때 부피가 커진다.', '커진 얼음이 틈을 벌려 암석을 부순다 → 물리적 풍화.'],
    targetTimeSec: 55,
    skillTags: ['풍화', '물리적 풍화'],
  },
  {
    unitOrder: 3,
    difficulty: 'applied',
    format: 'short',
    stem: '암석이 잘게 부서지거나 성분이 변하는 현상을 무엇이라고 하는가?',
    answer: '풍화',
    solutionSteps: ['정의 그대로 — 풍화.'],
    targetTimeSec: 30,
    skillTags: ['풍화'],
  },

  /* ── II-1. 중력과 탄성력 ── */
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '질량과 무게에 대한 설명으로 옳지 않은 것은?',
    choices: [
      { text: '질량은 장소가 달라져도 변하지 않는다.', fromConcept: '질량은 장소가 달라져도 변하지 않지만 무게는 중력의 크기에 따라 달라진다.' },
      { text: '무게는 중력의 크기에 따라 달라진다.', fromConcept: '질량은 장소가 달라져도 변하지 않지만 무게는 중력의 크기에 따라 달라진다.' },
      { text: '중력의 크기는 물체의 질량에 비례한다.', fromConcept: '지구가 물체를 끌어당기는 힘을 중력이라고 하며, 그 크기는 물체의 질량에 비례한다.' },
      { text: '달에 가면 질량이 지구에서의 6분의 1이 된다.', rule: 'concept_confusion' },
    ],
    answerIndex: 3,
    solutionSteps: ['달에서 6분의 1이 되는 것은 무게다.', '질량은 물질의 양이라 장소와 무관하다.'],
    targetTimeSec: 55,
    skillTags: ['질량', '무게', '중력'],
  },
  {
    unitOrder: 4,
    difficulty: 'applied',
    format: 'short',
    stem: '지구에서 무게가 60 N인 물체를 달로 가져갔다. 달에서의 무게는 약 몇 N인가? (달의 중력은 지구의 6분의 1)',
    answer: '10',
    solutionSteps: ['달의 중력 = 지구의 1/6', '60 N × 1/6 = 10 N'],
    targetTimeSec: 45,
    skillTags: ['무게', '중력', '계산'],
  },
  {
    unitOrder: 4,
    difficulty: 'advanced',
    format: 'step',
    stem: '용수철에 물체를 매달았더니 늘어났다가 물체를 떼자 원래 길이로 돌아왔다. 이때 작용한 힘의 이름을 쓰고, 그 힘의 방향을 물체가 당긴 방향과 비교해 서술하시오.',
    answer: '탄성력이며, 물체가 용수철을 당긴 방향과 반대 방향으로 작용한다.',
    solutionSteps: [
      '변형된 물체가 원래 모양으로 돌아가려는 힘 = 탄성력.',
      '탄성력은 변형시킨 힘과 반대 방향으로 작용한다.',
      '따라서 물체가 아래로 당겼다면 탄성력은 위쪽으로 작용한다.',
    ],
    targetTimeSec: 110,
    skillTags: ['탄성력', '힘의 방향', '서술형'],
  },

  /* ── II-2. 마찰력과 부력 ── */
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '마찰력의 크기를 크게 하는 방법으로 옳은 것은?',
    choices: [
      { text: '접촉면을 더 거칠게 만든다.', fromConcept: '마찰력의 크기는 접촉면이 거칠수록 커지고 물체를 누르는 힘이 클수록 커진다.' },
      { text: '접촉면을 더 매끄럽게 만든다.', rule: 'causal_reversal' },
      { text: '물체를 누르는 힘을 줄인다.', rule: 'causal_reversal' },
      { text: '마찰력은 항상 일정해서 바꿀 수 없다.', rule: 'scope_error' },
    ],
    answerIndex: 0,
    solutionSteps: ['마찰력은 접촉면이 거칠수록, 누르는 힘이 클수록 커진다.'],
    targetTimeSec: 50,
    skillTags: ['마찰력'],
  },
  {
    unitOrder: 5,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '부력에 대한 설명으로 옳지 않은 것은?',
    choices: [
      { text: '액체나 기체가 물체를 밀어 올리는 힘이다.', fromConcept: '액체나 기체가 물체를 밀어 올리는 힘을 부력이라고 하며, 물체가 밀어낸 액체의 무게와 같다.' },
      { text: '부력의 크기는 물체가 밀어낸 액체의 무게와 같다.', fromConcept: '액체나 기체가 물체를 밀어 올리는 힘을 부력이라고 하며, 물체가 밀어낸 액체의 무게와 같다.' },
      { text: '운동을 방해하는 힘이다.', rule: 'concept_confusion' },
      { text: '물에 잠긴 부피가 클수록 부력이 크다.', fromConcept: '액체나 기체가 물체를 밀어 올리는 힘을 부력이라고 하며, 물체가 밀어낸 액체의 무게와 같다.' },
    ],
    answerIndex: 2,
    solutionSteps: ['운동을 방해하는 힘은 마찰력이다.', '부력은 위로 밀어 올리는 힘이다.'],
    targetTimeSec: 55,
    skillTags: ['부력', '마찰력'],
  },
  {
    unitOrder: 5,
    difficulty: 'advanced',
    format: 'step',
    stem: '같은 크기의 쇠공과 나무공을 물에 넣었더니 나무공만 떴다. 두 공에 작용한 부력의 크기를 비교하고, 그럼에도 결과가 달라진 이유를 서술하시오.',
    answer: '완전히 잠겼을 때 밀어낸 물의 부피가 같으므로 부력은 같지만, 쇠공은 무게가 부력보다 커서 가라앉고 나무공은 무게가 부력보다 작아 뜬다.',
    solutionSteps: [
      '부력은 밀어낸 액체의 무게로 정해진다 → 부피가 같으면 부력도 같다.',
      '뜨고 가라앉는 것은 부력과 무게의 비교로 결정된다.',
      '쇠공: 무게 > 부력 → 가라앉음 / 나무공: 무게 < 부력 → 뜸.',
    ],
    targetTimeSec: 130,
    skillTags: ['부력', '무게', '서술형'],
  },

  /* ── III-1. 입자의 운동 ── */
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'mc_correct',
    stem: '따뜻한 물과 찬물에 잉크를 똑같이 떨어뜨렸더니 따뜻한 물에서 잉크가 더 빨리 퍼졌다. 그 이유로 옳은 것은?',
    choices: [
      { text: '온도가 높아 입자의 운동이 활발하기 때문이다.', fromConcept: '온도가 높아지면 입자의 운동이 활발해지기 때문에 확산이 빠르게 일어난다.' },
      { text: '온도가 높아 입자의 운동이 둔해지기 때문이다.', rule: 'causal_reversal' },
      { text: '따뜻한 물에는 입자가 더 많기 때문이다.', rule: 'partial_truth' },
      { text: '확산은 온도와 관계없이 항상 같은 속도로 일어난다.', rule: 'scope_error' },
    ],
    answerIndex: 0,
    solutionSteps: ['온도 ↑ → 입자 운동 활발 → 확산 빠름.'],
    targetTimeSec: 55,
    skillTags: ['확산', '입자 운동', '온도'],
  },
  {
    unitOrder: 6,
    difficulty: 'applied',
    format: 'short',
    stem: '기체 입자가 스스로 퍼져 나가는 현상을 무엇이라고 하는가?',
    answer: '확산',
    solutionSteps: ['정의 그대로 — 확산.'],
    targetTimeSec: 30,
    skillTags: ['확산'],
  },

  /* ── III-2. 압력과 부피 ── */
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'short',
    stem: '온도가 일정할 때, 압력이 1기압인 곳에서 부피가 600 mL인 기체를 압력이 3기압인 곳으로 옮겼다. 부피는 몇 mL가 되는가?',
    answer: '200',
    solutionSteps: ['보일 법칙: 온도 일정 → 부피는 압력에 반비례', '1 × 600 = 3 × V', 'V = 200 mL'],
    targetTimeSec: 60,
    skillTags: ['보일 법칙', '계산'],
  },
  {
    unitOrder: 7,
    difficulty: 'applied',
    format: 'mc_incorrect',
    stem: '기체의 부피 변화에 대한 설명으로 옳지 않은 것은?',
    choices: [
      { text: '온도가 일정할 때 부피는 압력에 반비례한다.', fromConcept: '온도가 일정할 때 기체의 부피는 압력에 반비례하며, 이를 보일 법칙이라고 한다.' },
      { text: '압력이 일정할 때 온도가 높아지면 부피가 커진다.', fromConcept: '압력이 일정할 때 기체의 부피는 온도가 높아질수록 커지며, 이를 샤를 법칙이라고 한다.' },
      { text: '온도가 일정할 때 압력을 2배로 하면 부피도 2배가 된다.', rule: 'causal_reversal' },
      { text: '온도가 일정할 때 기체의 부피와 압력의 곱은 일정하다.', fromConcept: '온도가 일정할 때 기체의 부피는 압력에 반비례하며, 이를 보일 법칙이라고 한다.' },
    ],
    answerIndex: 2,
    solutionSteps: ['반비례이므로 압력이 2배면 부피는 1/2배다.', '2배가 된다는 것은 정비례로 잘못 읽은 것이다.'],
    targetTimeSec: 60,
    skillTags: ['보일 법칙', '샤를 법칙'],
  },
  {
    unitOrder: 7,
    difficulty: 'advanced',
    format: 'step',
    stem: '높은 산에 올라갔더니 가지고 간 과자 봉지가 부풀어 올랐다. 봉지 안 기체의 양은 변하지 않았다고 할 때, 이 현상을 압력과 부피의 관계로 설명하시오.',
    answer: '높은 곳은 바깥 대기압이 낮으므로, 온도가 크게 변하지 않는다면 봉지 안 기체의 부피가 커져 봉지가 부푼다.',
    solutionSteps: [
      '고도가 높아지면 대기압이 낮아진다.',
      '온도가 일정할 때 부피는 압력에 반비례한다 (보일 법칙).',
      '바깥 압력 ↓ → 안쪽 기체 부피 ↑ → 봉지가 부푼다.',
    ],
    targetTimeSec: 120,
    skillTags: ['보일 법칙', '대기압', '서술형'],
  },
];

const SCIENCE: SubjectCurriculum = {
  subject: 'science',
  weeklyHours: 3,
  curriculumVer: '2022개정',
  units: UNITS,
  authored: AUTHORED,
};

export default SCIENCE;
