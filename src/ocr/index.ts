/**
 * 캡처 인식 프로바이더.
 *
 * v0.1의 기본값은 `manual` — 네트워크도 API 키도 없이 돌아간다 (CLAUDE.md 규칙 5).
 * 사진을 찍고 텍스트를 직접 치는 경로가 항상 살아 있어야, 지하철에서도 앱이 죽지 않는다.
 *
 * Claude Vision 프로바이더는 손글씨와 형광펜 강조를 한 번에 처리한다.
 * 야간 배치에서만 부르고, 실시간 화면에서 기다리게 하지 않는다.
 */
import type { SubjectKey } from '../types';

export interface RecognizeInput {
  localUri: string;
  subject: SubjectKey;
  sourceType: 'handout' | 'notebook' | 'textbook' | 'workbook' | 'past_exam';
  /** 사용자가 직접 친 텍스트 (manual 프로바이더용) */
  manualText?: string;
}

export interface EmphasisRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'highlight' | 'star' | 'underline';
  /** 이 영역에 걸린 텍스트. 개념카드 emphasisScore 계산에 쓰인다 */
  text?: string;
}

export interface RecognizeResult {
  text: string;
  /** 0~1. 0.85 미만이면 검수 큐로 (SPEC 8) */
  confidence: number;
  emphasisRegions: EmphasisRegion[];
  /** 인식기가 문장 단위로 끊어 준 개념 후보. 없으면 후처리에서 문장 분리한다 */
  conceptCandidates?: Array<{ text: string; terms: string[]; emphasized: boolean }>;
  provider: ProviderId;
  /** 인식기가 스스로 애매하다고 표시한 부분. 검수 화면에서 강조한다 */
  uncertainSpans?: Array<{ start: number; end: number; note: string }>;
}

export type ProviderId = 'manual' | 'claude_vision';

export interface OcrProvider {
  id: ProviderId;
  label: string;
  /** 네트워크가 필요한가. false면 비행기 모드에서도 쓸 수 있다 */
  needsNetwork: boolean;
  /** 지금 쓸 수 있는 상태인가 (API 키 등) */
  isAvailable: () => Promise<boolean>;
  recognize: (input: RecognizeInput) => Promise<RecognizeResult>;
}

const registry = new Map<ProviderId, OcrProvider>();

export function registerProvider(p: OcrProvider) {
  registry.set(p.id, p);
}

export function getProvider(id: ProviderId): OcrProvider | undefined {
  return registry.get(id);
}

export function listProviders(): OcrProvider[] {
  return [...registry.values()];
}

/**
 * 프로바이더 선택. 요청한 것이 없거나 준비가 안 됐으면 manual로 떨어진다.
 * 조용히 실패하지 않는다 — 왜 떨어졌는지 함께 돌려준다.
 */
export async function resolveProvider(
  preferred: ProviderId,
): Promise<{ provider: OcrProvider; fellBack: string | null }> {
  const manual = registry.get('manual');
  if (!manual) throw new Error('manual 프로바이더가 등록되지 않았습니다');

  if (preferred === 'manual') return { provider: manual, fellBack: null };

  const p = registry.get(preferred);
  if (!p) return { provider: manual, fellBack: preferred + ' 프로바이더가 없어 직접 입력으로 전환했어요.' };

  if (!(await p.isAvailable())) {
    return { provider: manual, fellBack: p.label + ' 준비가 안 돼서 직접 입력으로 전환했어요. 설정에서 확인해 주세요.' };
  }
  return { provider: p, fellBack: null };
}
