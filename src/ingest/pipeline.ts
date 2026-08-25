/**
 * 캡처 파이프라인 — SPEC 8
 *
 *   [촬영] → [인식] → [자동 태깅] → [검수] → [문항 생성 대기열]
 *
 * 산출물 3종: concept_card / raw_item / emphasis_log.
 * v0.1은 concept_card 와 그로부터 만든 blank 문항까지만 만든다.
 *
 * 원본 사진은 기기 로컬에만 남는다. DB에는 경로와 파생물만 (CLAUDE.md 규칙 2).
 */
import type { SubjectKey, Capture, Choice } from '../types';
import { findBlankCandidates, maskSentence, worthAsking } from '../engine/blanks';
import { buildMcCorrect, buildMcIncorrect, type TrueStatement } from '../engine/distractors';
import { getSetting } from '../db/client';
import {
  insertCapture,
  insertConceptCard,
  insertItems,
  setCaptureStatus,
  updateCaptureOcr,
  type NewItem,
} from '../db/repo';
import { resolveProvider, type ProviderId, type RecognizeResult } from '../ocr';
import { EXAM_NOTE_RE, emphasisScoreOf, extractTerms, splitSentences } from './text';
import { nowIso } from '../engine/spacedRepetition';
// 등록소를 거친다 — 파이프라인이 AI SDK 를 직접 끌고 오지 않게 (ai/registry.ts 머리말)
import { generateItemsFor } from '../ai/registry';
import type { GeneratedChoice, GeneratedItem } from '../ai/itemGate';

export interface IngestInput {
  localUri: string;
  subject: SubjectKey;
  sourceType: Capture['sourceType'];
  provider: ProviderId;
  manualText?: string;
  /** v0.2부터. 4지선다까지 만들지 여부 */
  generateChoices?: boolean;
}

export interface IngestResult {
  captureId: string;
  status: Capture['status'];
  conceptCardCount: number;
  itemCount: number;
  /** 검수가 필요한 이유. null이면 바로 문제은행에 들어갔다 */
  needsReviewReason: string | null;
  /** 프로바이더가 바뀌었으면 그 이유 */
  providerNote: string | null;
}

export async function ingestCapture(input: IngestInput): Promise<IngestResult> {
  const { provider, fellBack } = await resolveProvider(input.provider);

  const captureId = await insertCapture({
    subject: input.subject,
    sourceType: input.sourceType,
    localUri: input.localUri,
    capturedAt: nowIso(),
    ocrText: null,
    ocrConfidence: null,
    emphasisRegions: [],
    status: 'pending',
  });

  let recognized: RecognizeResult;
  try {
    recognized = await provider.recognize({
      localUri: input.localUri,
      subject: input.subject,
      sourceType: input.sourceType,
      manualText: input.manualText,
    });
  } catch (e) {
    // 인식 실패도 캡처는 남긴다. 사진은 이미 찍혔고, 나중에 다시 돌릴 수 있다.
    await setCaptureStatus(captureId, 'needs_review');
    throw Object.assign(new Error('인식에 실패했어요: ' + String(e)), { captureId });
  }

  const threshold = Number(await getSetting('ocr_review_threshold', '0.85'));
  const status = await updateCaptureOcr(captureId, recognized.text, recognized.confidence, threshold);

  // 신뢰도가 낮으면 문항을 만들지 않는다. 잘못 읽은 개념이 문제로 나가면 안 된다.
  if (status === 'needs_review') {
    return {
      captureId,
      status,
      conceptCardCount: 0,
      itemCount: 0,
      needsReviewReason:
        '글씨를 확실히 읽지 못했어요 (' + Math.round(recognized.confidence * 100) + '%). 검수에서 확인해 주세요.',
      providerNote: fellBack,
    };
  }

  const built = await buildFromRecognition(captureId, input, recognized);
  await setCaptureStatus(captureId, 'ingested');

  return {
    captureId,
    status: 'ingested',
    ...built,
    needsReviewReason: null,
    providerNote: fellBack,
  };
}

/** 검수 큐에서 사람이 텍스트를 고친 뒤 다시 부르는 경로 */
export async function reingestCorrected(
  captureId: string,
  corrected: { subject: SubjectKey; sourceType: Capture['sourceType']; text: string; generateChoices?: boolean },
): Promise<{ conceptCardCount: number; itemCount: number }> {
  await updateCaptureOcr(captureId, corrected.text, 1, 0.85);

  const sentences = splitSentences(corrected.text.replace(/==(.+?)==/g, '$1'));
  const emphasized = new Set<string>();
  for (const m of corrected.text.matchAll(/==(.+?)==/g)) emphasized.add(m[1].trim());

  const recognized: RecognizeResult = {
    text: corrected.text.replace(/==(.+?)==/g, '$1'),
    confidence: 1,
    emphasisRegions: [],
    conceptCandidates: sentences.map((s) => ({
      text: s,
      terms: extractTerms(s),
      emphasized: [...emphasized].some((e) => s.includes(e)),
    })),
    provider: 'manual',
  };

  const built = await buildFromRecognition(
    captureId,
    {
      subject: corrected.subject,
      sourceType: corrected.sourceType,
      generateChoices: corrected.generateChoices,
      // 검수에서 사람이 고친 텍스트다. 생성까지 다시 돌리면 비용이 두 번 나가고,
      // 무엇보다 사람이 이미 확인한 문장이라 기초로 충분하다.
      provider: 'manual',
    },
    recognized,
  );
  await setCaptureStatus(captureId, 'ingested');
  return built;
}

/* ─────────────────── 개념카드 · 문항 생성 ─────────────────── */

async function buildFromRecognition(
  captureId: string,
  input: Pick<IngestInput, 'subject' | 'sourceType' | 'generateChoices'> & { provider?: ProviderId },
  r: RecognizeResult,
): Promise<{ conceptCardCount: number; itemCount: number }> {
  const candidates =
    r.conceptCandidates?.length
      ? r.conceptCandidates
      : splitSentences(r.text).map((text) => ({ text, terms: extractTerms(text), emphasized: false }));

  const allTerms = [...new Set(candidates.flatMap((c) => c.terms))];
  const items: NewItem[] = [];
  const trueStatements: TrueStatement[] = [];
  let cardCount = 0;

  for (const c of candidates) {
    const emphasisScore = emphasisScoreOf({
      emphasized: c.emphasized,
      hasStar: r.emphasisRegions.some((e) => e.kind === 'star' && e.text && c.text.includes(e.text)),
      hasExamNote: EXAM_NOTE_RE.test(c.text),
    });

    const blanks = findBlankCandidates(c.text, {
      subject: input.subject,
      termHints: c.terms.length ? c.terms : allTerms,
      max: 3,
    });

    await insertConceptCard({
      subject: input.subject,
      text: c.text,
      blankCandidates: blanks.map(({ start, end, kind }) => ({ start, end, kind })),
      sourceCaptureId: captureId,
      emphasisScore,
    });
    cardCount += 1;

    // 원문에서 위치가 확인된 참 진술. 선택지의 근거가 된다 (CLAUDE.md 규칙 4)
    const at = r.text.indexOf(c.text);
    if (at >= 0) {
      trueStatements.push({
        text: c.text,
        sourceSpan: { captureId, start: at, end: at + c.text.length },
        siblingTerms: allTerms,
      });
    }

    // 괄호 넣기 — 1순위는 무조건, 2순위는 값어치가 있을 때만 (engine/blanks).
    // 전에는 여기서 slice(0,2) 로 점수와 무관하게 두 개를 냈다. 같은 규칙을
    // 시드에만 넣어 뒀던 탓에, 정작 아이가 직접 찍어 올린 유인물에서만
    // 조사 빈칸이 그대로 나오고 있었다.
    for (const b of worthAsking(blanks)) {
      const { stem, answer } = maskSentence(c.text, b);
      items.push({
        subject: input.subject,
        difficulty: b.kind === 'term' ? 'basic' : 'applied',
        targetTimeSec: b.kind === 'term' ? 30 : 40,
        format: 'blank',
        stem,
        answer,
        solutionSteps: [c.text],
        sourceType: input.sourceType,
        sourceCaptureId: captureId,
        emphasisScore,
        skillTags: c.terms,
      });
    }
  }

  // 4지선다 (v0.2). 참 진술이 4개 이상 모여야 mc_incorrect를 만들 수 있다.
  if (input.generateChoices && trueStatements.length >= 4) {
    for (const st of trueStatements) {
      const mc = buildMcCorrect(st, input.subject);
      if (!mc) continue;
      items.push({
        subject: input.subject,
        difficulty: 'applied',
        targetTimeSec: 55,
        format: 'mc_correct',
        stem: '다음 중 옳은 것은?',
        choices: withExplanations(mc),
        answer: mc.answerId,
        solutionSteps: [st.text],
        sourceType: input.sourceType,
        sourceCaptureId: captureId,
        emphasisScore: 0,
      });
      break; // 한 캡처에서 mc_correct 는 1개만. 같은 유형이 몰리면 지루하다
    }

    const mcIncorrect = buildMcIncorrect(trueStatements, input.subject);
    if (mcIncorrect) {
      items.push({
        subject: input.subject,
        difficulty: 'applied',
        targetTimeSec: 60,
        format: 'mc_incorrect',
        stem: '다음 중 옳지 않은 것은?',
        choices: withExplanations(mcIncorrect),
        answer: mcIncorrect.answerId,
        solutionSteps: [mcIncorrect.explanations[mcIncorrect.answerId] ?? ''].filter(Boolean),
        sourceType: input.sourceType,
        sourceCaptureId: captureId,
        emphasisScore: 0,
      });
    }
  }

  // 응용·심화 (SPEC 8의 문항 생성 대기열).
  //
  // 여기까지 기계가 만든 건 기초뿐이다. 4지선다도 참 진술 4개가 모여야 겨우 하나 나오고,
  // 심화는 규칙 조합으로 만들 수 있는 게 아니라 아예 안 나왔다. 그래서 아이가 찍어 올린
  // 유인물은 영원히 기초에만 머물렀다 — "오늘 배운 걸 오늘 문제로" 가 절반만 지켜졌다.
  //
  // 실패는 조용히 넘어간다. 기초 문항은 이미 만들어져 있고, 캡처를 실패시키면 안 된다.
  const generated = await generateApplied(
    { subject: input.subject, provider: input.provider },
    candidates,
  );

  for (const g of generated) {
    items.push({
      subject: input.subject,
      difficulty: g.difficulty,
      targetTimeSec: g.targetTimeSec,
      format: g.format,
      stem: g.stem,
      choices: g.choices?.map((c, i) => toChoice(c, i, captureId, r.text)) ?? null,
      answer: g.choices ? 'c' + (g.answerIndex ?? 0) : (g.answer ?? ''),
      solutionSteps: g.solutionSteps,
      sourceType: input.sourceType,
      sourceCaptureId: captureId,
      emphasisScore: 0,
      skillTags: g.skillTags,
      // 수학은 계산 문항을 애초에 만들지 않았다 (generateItems 의 관문).
      // 남은 건 근거가 인용된 개념 문항뿐이라 규칙 4가 지킨다.
      verified: true,
    });
  }

  if (items.length) await insertItems(items);
  return { conceptCardCount: cardCount, itemCount: items.length };
}

/**
 * 응용·심화를 만든다 (SPEC 8의 문항 생성 대기열).
 *
 * **`claude_vision` 일 때만** 부른다. 이유가 둘이다.
 *   - 생성은 네트워크가 필요하다. `manual` 은 오프라인 우선 모드라 여기서 네트워크를
 *     쓰면 그 약속이 깨진다 (규칙 5).
 *   - 그 덕에 무거운 SDK 를 정말 쓸 때만 불러온다. Node 통합 점검은 `manual` 로 도니
 *     react-native 를 끌고 오지 않는다.
 */
async function generateApplied(
  input: { subject: SubjectKey; provider?: ProviderId },
  candidates: Array<{ text: string; emphasized: boolean }>,
): Promise<GeneratedItem[]> {
  if (input.provider !== 'claude_vision') return [];
  return generateItemsFor({
    subject: input.subject,
    concepts: candidates.map((c) => c.text),
    emphasized: candidates.filter((c) => c.emphasized).map((c) => c.text),
  });
}

/**
 * 생성된 선택지를 문제은행 형태로. 참 진술에는 원문 위치를 붙인다 (규칙 4).
 *
 * 인용이 원문과 같은지는 generateItems 가 이미 걸렀다. 여기서는 위치만 찾는다.
 */
function toChoice(c: GeneratedChoice, i: number, captureId: string, sourceText: string): Choice {
  const out: Choice = { id: 'c' + i, text: c.text };
  if (c.explanation) out.explanation = c.explanation;
  if (c.rule) out.distractorRule = c.rule;
  if (c.fromConcept) {
    const at = sourceText.indexOf(c.fromConcept);
    if (at >= 0) out.sourceSpan = { captureId, start: at, end: at + c.fromConcept.length };
  }
  return out;
}

/**
 * 선택지별 해설을 **선택지 객체에 직접 붙인다.**
 *
 * 전에는 해설을 `solutionSteps` 배열에 선택지 순서대로 늘어놓고 화면이
 * `solutionSteps[index]` 로 되찾아 갔다. 위치로 짝을 맞추는 구조라
 * 한쪽만 바뀌면 조용히 어긋난다 — 실제로 어긋나 있었다.
 * 이제 위치 규약이 없으므로 섞든 걸러내든 해설이 따라다닌다.
 */
function withExplanations(built: { choices: Choice[]; explanations: Record<string, string> }): Choice[] {
  return built.choices.map((c) => {
    const explanation = built.explanations[c.id];
    return explanation ? { ...c, explanation } : c;
  });
}
