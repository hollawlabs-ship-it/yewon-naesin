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
import { findBlankCandidates, maskSentence } from '../engine/blanks';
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
    { subject: corrected.subject, sourceType: corrected.sourceType, generateChoices: corrected.generateChoices },
    recognized,
  );
  await setCaptureStatus(captureId, 'ingested');
  return built;
}

/* ─────────────────── 개념카드 · 문항 생성 ─────────────────── */

async function buildFromRecognition(
  captureId: string,
  input: Pick<IngestInput, 'subject' | 'sourceType' | 'generateChoices'>,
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

    // 괄호 넣기 — 문장당 최대 2개. 3개를 넘기면 문장이 안 읽힌다.
    for (const b of blanks.slice(0, 2)) {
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

  if (items.length) await insertItems(items);
  return { conceptCardCount: cardCount, itemCount: items.length };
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
