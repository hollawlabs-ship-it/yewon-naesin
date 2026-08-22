/**
 * 디자인 토큰. 화면 코드에서 하드코딩된 hex·임의 padding 금지 (CLAUDE.md 작업 방식).
 * 값을 바꾸고 싶으면 여기만 고친다.
 */

export const color = {
  /* 지면 */
  bg: '#F5F7FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F3F8',
  line: '#E6EBF2',
  lineStrong: '#D3DBE6',

  /* 글자 */
  text: '#1B2430',
  textMuted: '#5A6879',
  textFaint: '#9AA6B4',
  onAccent: '#FFFFFF',

  /* 강조 */
  accent: '#2F6FED',
  accentSoft: '#EAF1FE',

  /* 상태 */
  correct: '#17A673',
  correctSoft: '#E8F7F1',
  wrong: '#E14B4B',
  wrongSoft: '#FEF6F6',
  warn: '#E08A1E',
  warnSoft: '#FDF4E6',

  /* 과목 (5과목 고정) */
  korean: '#C2603F',
  math: '#2F6FED',
  english: '#6B4FD1',
  social: '#E08A1E',
  science: '#17A673',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  section: 40,
} as const;

export const radius = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

export const font = {
  /** 눈금·라벨 */
  micro: { fontSize: 11, lineHeight: 15, letterSpacing: 0.12 },
  caption: { fontSize: 12, lineHeight: 17 },
  body: { fontSize: 14, lineHeight: 21 },
  /** 문항 발문. 한 손에 들고 읽는 크기 */
  stem: { fontSize: 17, lineHeight: 27 },
  title: { fontSize: 20, lineHeight: 28 },
  display: { fontSize: 30, lineHeight: 38 },
} as const;

export const weight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/** 그림자는 카드 1종만. 화면마다 다른 그림자를 만들지 않는다. */
export const shadow = {
  card: {
    shadowColor: '#1B2430',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;

/** 시그니처 모션은 채점 스탬프 하나뿐 (SPEC 9). 나머지는 조용하게. */
export const motion = {
  quiet: 160,
  stamp: 420,
} as const;

export const SUBJECT_LABEL = {
  korean: '국어',
  math: '수학',
  english: '영어',
  social: '사회',
  science: '과학',
} as const;

export const SUBJECT_COLOR = {
  korean: color.korean,
  math: color.math,
  english: color.english,
  social: color.social,
  science: color.science,
} as const;

export const DIFFICULTY_LABEL = {
  basic: '기초',
  applied: '응용',
  advanced: '심화',
} as const;

export const FORMAT_LABEL = {
  blank: '괄호 넣기',
  mc_correct: '옳은 것 고르기',
  mc_incorrect: '옳지 않은 것 고르기',
  short: '단답',
  step: '서술형',
} as const;

export const CAUSE_LABEL = {
  concept_gap: '개념 미형성',
  calc_slip: '계산 실수',
  misread: '문제 해석 오류',
  careless: '부주의',
  timeout: '시간 부족',
} as const;

export const STAGE_LABEL = {
  concept: '개념',
  basic: '기초',
  applied: '응용',
  advanced: '심화',
} as const;

/** 세션 진행 단계 (SPEC 1). 기초는 공통 → 내 자료 순서로 두 번 돈다 */
export const PHASE_LABEL = {
  common_concept: '공통 개념',
  common_basic: '공통 문제',
  mine_concept: '내 자료 개념',
  mine_basic: '내 자료 문제',
  applied: '응용',
  advanced: '심화',
} as const;

export const LEVEL_LABEL = {
  basic: '기초',
  applied: '응용',
  advanced: '심화',
} as const;

export const LEVEL_COLOR = {
  basic: color.accent,
  applied: color.warn,
  advanced: color.wrong,
} as const;
