/**
 * 문항 생성기 등록소 — **순수 모듈.**
 *
 * 파이프라인이 `ai/generateItems` 를 직접 import 하면 그 파일이 곧
 * `@anthropic-ai/sdk` 와 `expo-secure-store` 를 끌고 온다. 그러면 Node 에서 도는
 * 통합 점검(`check:db`)이 react-native 를 트랜스폼하지 못해 통째로 죽는다.
 *
 * OCR 프로바이더가 이미 같은 문제를 이 방식으로 풀고 있다 (`src/ocr/index.ts`).
 * 무거운 쪽이 자기를 등록하고, 파이프라인은 등록된 것이 있으면 쓴다.
 * 등록이 없으면 생성을 건너뛴다 — 기초 문항은 이미 만들어져 있으므로
 * 캡처는 그대로 성공한다 (규칙 5, 6).
 */
import type { GeneratedItem } from './itemGate';
import type { SubjectKey } from '../types';

export interface GenerateRequest {
  subject: SubjectKey;
  /** 이 캡처에서 뽑은 개념 문장. 문항의 근거가 된다 */
  concepts: string[];
  /** 형광펜·별표가 걸린 문장 */
  emphasized?: string[];
}

export type ItemGenerator = (req: GenerateRequest) => Promise<GeneratedItem[]>;

let generator: ItemGenerator | null = null;

export function registerItemGenerator(fn: ItemGenerator): void {
  generator = fn;
}

/** 등록된 생성기가 없으면 빈 배열. 부르는 쪽은 실패와 미등록을 구분할 필요가 없다. */
export async function generateItemsFor(req: GenerateRequest): Promise<GeneratedItem[]> {
  if (!generator) return [];
  try {
    return await generator(req);
  } catch {
    // 생성 실패로 캡처를 죽이지 않는다.
    return [];
  }
}
