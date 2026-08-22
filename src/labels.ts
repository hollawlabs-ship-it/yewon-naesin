/**
 * 도메인 용어의 한국어 표기. **여기가 유일한 출처다.**
 *
 * 화면·엔진·리포트가 각자 자기 표를 들고 있으면, 한 곳에서 "서술형"을
 * "논술형"으로 고쳤을 때 나머지 두 곳이 조용히 옛 이름을 계속 쓴다.
 *
 * theme/tokens.ts 에 두지 않는 이유: 엔진이 UI 테마를 import 하게 되면
 * 레이어가 뒤집힌다. 라벨은 도메인 지식이지 디자인 토큰이 아니다.
 */
import type { Difficulty, ErrorCause, ItemFormat, SourceScope, SubjectKey } from './types';

export const SUBJECT_KO: Record<SubjectKey, string> = {
  korean: '국어',
  math: '수학',
  english: '영어',
  social: '사회',
  science: '과학',
};

export const DIFFICULTY_KO: Record<Difficulty, string> = {
  basic: '기초',
  applied: '응용',
  advanced: '심화',
};

export const FORMAT_KO: Record<ItemFormat, string> = {
  blank: '괄호 넣기',
  mc_correct: '옳은 것 고르기',
  mc_incorrect: '옳지 않은 것 고르기',
  short: '단답',
  step: '서술형',
};

export const CAUSE_KO: Record<ErrorCause, string> = {
  concept_gap: '개념 미형성',
  calc_slip: '계산 실수',
  misread: '문제 해석 오류',
  careless: '부주의',
  timeout: '시간 부족',
};

export const SCOPE_KO: Record<SourceScope, string> = {
  common: '공통',
  mine: '내 자료',
};
