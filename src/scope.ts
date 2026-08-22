/**
 * 자료 출처 구분 (SPEC 1).
 *
 * 세션이 "공통 → 내 자료" 순서로 도는 기준이 이 한 줄이다.
 * 나눠받은 유인물(`handout`)은 선생님이 준 것이지만 **내 자료**다 —
 * 오늘 배운 것이고, 공통 문제은행에는 없는 내용이기 때문이다.
 *
 * db/repo 와 engine 이 함께 쓰기 때문에 어느 쪽에도 두지 않는다.
 * (repo 가 engine/sessionBuilder 를 import 하면 데이터 계층이 도메인 조립기에 묶인다.)
 */
import type { SourceScope, SourceType } from './types';

const MINE: SourceType[] = ['handout', 'notebook'];

export function scopeOfSource(sourceType: string): SourceScope {
  return (MINE as string[]).includes(sourceType) ? 'mine' : 'common';
}
