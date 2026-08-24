/**
 * 교육과정 레지스트리 (교무부 공용)
 *
 * 과목 모듈은 각자 자기 파일만 소유한다. 여기는 그 목록일 뿐이다.
 * 과목 선생님은 이 파일을 고칠 일이 없다 — 5과목이 이미 다 등록되어 있다.
 *
 * ⚠ 공용 파일. 구조를 바꿔야 하면 교무부장에게 올린다.
 */
import type { SubjectKey } from '../../types';
import type { SubjectCurriculum } from './types';
import KOREAN from './korean';
import MATH from './math';
import ENGLISH from './english';
import SOCIAL from './social';
import SCIENCE from './science';

export const CURRICULA: Record<SubjectKey, SubjectCurriculum> = {
  korean: KOREAN,
  math: MATH,
  english: ENGLISH,
  social: SOCIAL,
  science: SCIENCE,
};

/** 단원이 하나라도 있는 과목만. 빈 과목은 시드가 건너뛴다. */
export function seededCurricula(): SubjectCurriculum[] {
  return Object.values(CURRICULA).filter((c) => c.units.length > 0);
}

export type { AuthoredChoice, AuthoredItem, CurriculumUnit, SubjectCurriculum } from './types';
