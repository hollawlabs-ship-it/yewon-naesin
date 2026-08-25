/**
 * 도메인 질의. 화면과 스토어는 여기만 부른다.
 * SQL 문자열이 화면 코드로 새어 나가지 않게 한다.
 */
import type {
  Attempt,
  Capture,
  ConceptCard,
  Choice,
  ErrorCause,
  Item,
  ItemFormat,
  SubjectKey,
} from '../types';
import type { PoolConceptCard, PoolItem } from '../engine/sessionBuilder';
import { all, json, one, run, tx, uid } from './client';
import { nextReview, nowIso, ymd } from '../engine/spacedRepetition';
import { scopeOfSource } from '../scope';

/* ═══════════════ 캡처 ═══════════════ */

interface CaptureRow {
  id: string;
  subject: SubjectKey;
  source_type: Capture['sourceType'];
  local_uri: string;
  captured_at: string;
  ocr_text: string | null;
  ocr_confidence: number | null;
  emphasis_regions: string | null;
  status: Capture['status'];
}

const toCapture = (r: CaptureRow): Capture => ({
  id: r.id,
  subject: r.subject,
  sourceType: r.source_type,
  localUri: r.local_uri,
  capturedAt: r.captured_at,
  ocrText: r.ocr_text,
  ocrConfidence: r.ocr_confidence,
  emphasisRegions: json(r.emphasis_regions, []),
  status: r.status,
});

export async function insertCapture(c: Omit<Capture, 'id'> & { id?: string }): Promise<string> {
  const id = c.id ?? uid('cap');
  await run(
    `INSERT INTO capture(id, subject, source_type, local_uri, captured_at, ocr_text, ocr_confidence, emphasis_regions, status)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [
      id,
      c.subject,
      c.sourceType,
      c.localUri,
      c.capturedAt,
      c.ocrText,
      c.ocrConfidence,
      JSON.stringify(c.emphasisRegions ?? []),
      c.status,
    ],
  );
  return id;
}

export async function updateCaptureOcr(
  id: string,
  ocrText: string,
  confidence: number,
  threshold: number,
): Promise<Capture['status']> {
  const status: Capture['status'] = confidence < threshold ? 'needs_review' : 'ocr_done';
  await run('UPDATE capture SET ocr_text = ?, ocr_confidence = ?, status = ? WHERE id = ?', [
    ocrText,
    confidence,
    status,
    id,
  ]);
  return status;
}

export async function setCaptureStatus(id: string, status: Capture['status']): Promise<void> {
  await run('UPDATE capture SET status = ? WHERE id = ?', [status, id]);
}

export const listCaptures = async (limit = 50) =>
  (await all<CaptureRow>('SELECT * FROM capture ORDER BY captured_at DESC LIMIT ?', [limit])).map(toCapture);

/** 검수 큐. OCR 신뢰도가 낮은 것만 (SPEC 8). 하루 2~3건을 넘기면 임계값을 낮춘다. */
export const listReviewQueue = async () =>
  (
    await all<CaptureRow>("SELECT * FROM capture WHERE status = 'needs_review' ORDER BY captured_at ASC")
  ).map(toCapture);

export const capturedSubjectsOn = async (date: string): Promise<SubjectKey[]> => {
  const rows = await all<{ subject: SubjectKey }>(
    'SELECT DISTINCT subject FROM capture WHERE substr(captured_at, 1, 10) = ?',
    [date],
  );
  return rows.map((r) => r.subject);
};

export const captureCountOn = async (date: string): Promise<number> => {
  const row = await one<{ n: number }>('SELECT COUNT(*) AS n FROM capture WHERE substr(captured_at,1,10) = ?', [date]);
  return row?.n ?? 0;
};

/* ═══════════════ 개념 카드 ═══════════════ */

interface CardRow {
  id: string;
  subject: SubjectKey;
  unit_id: string | null;
  text: string;
  blank_candidates: string;
  capture_id: string | null;
  emphasis_score: number;
  /** unit 조인으로만 채워진다. SELECT * 로 읽으면 없다 */
  standard_code?: string | null;
  /** capture 조인으로만 채워진다 */
  created_at?: string | null;
  /** capture 조인으로만 채워진다. 공통/내 자료를 가르는 값 */
  source_type?: Capture['sourceType'] | null;
}

export interface NewConceptCard {
  id?: string;
  subject: SubjectKey;
  unitId?: string | null;
  text: string;
  blankCandidates: ConceptCard['blankCandidates'];
  sourceCaptureId: string;
  emphasisScore: number;
}

export async function insertConceptCard(c: NewConceptCard): Promise<string> {
  const id = c.id ?? uid('card');
  await run(
    `INSERT INTO concept_card(id, subject, unit_id, text, blank_candidates, capture_id, emphasis_score)
     VALUES (?,?,?,?,?,?,?)`,
    [id, c.subject, c.unitId ?? null, c.text, JSON.stringify(c.blankCandidates), c.sourceCaptureId, c.emphasisScore],
  );
  return id;
}

export async function listConceptCards(subject: SubjectKey, limit = 200) {
  const rows = await all<CardRow>(
    `SELECT cc.*, u.standard_code, c.captured_at AS created_at, c.source_type AS source_type
       FROM concept_card cc
       LEFT JOIN unit u ON u.id = cc.unit_id
       LEFT JOIN capture c ON c.id = cc.capture_id
      WHERE cc.subject = ?
      ORDER BY c.captured_at DESC
      LIMIT ?`,
    [subject, limit],
  );
  return rows;
}

export async function conceptCardPool(subject: SubjectKey): Promise<PoolConceptCard[]> {
  const rows = await listConceptCards(subject);
  return rows.map((r) => ({
    id: r.id,
    subject: r.subject,
    standardCode: r.standard_code ?? null,
    emphasisScore: r.emphasis_score,
    createdAt: r.created_at ?? new Date(0).toISOString(),
    scope: scopeOfSource(r.source_type ?? 'textbook'),
  }));
}

export async function getConceptCards(ids: string[]) {
  if (!ids.length) return [];
  const marks = ids.map(() => '?').join(',');
  return all<CardRow>('SELECT * FROM concept_card WHERE id IN (' + marks + ')', ids);
}

/* ═══════════════ 문항 ═══════════════ */

interface ItemRow {
  id: string;
  subject: SubjectKey;
  unit_id: string | null;
  curriculum_ver: Item['curriculumVer'];
  textbook_isbn: string | null;
  standard_code: string | null;
  skill_tags: string;
  difficulty: Item['difficulty'];
  irt_b: number;
  target_time_sec: number;
  format: ItemFormat;
  stem: string;
  choices: string | null;
  answer: string;
  solution_steps: string;
  source_type: Item['source']['type'];
  source_capture_id: string | null;
  emphasis_score: number;
  variant_of: string | null;
  verified: number;
  exposure_count: number;
  last_seen: string | null;
  next_due: string | null;
  review_stage: number;
  created_at: string;
}

export const toItem = (r: ItemRow): Item => ({
  id: r.id,
  subject: r.subject,
  curriculumVer: r.curriculum_ver,
  textbookIsbn: r.textbook_isbn,
  unitId: r.unit_id,
  unitPath: [],
  standardCode: r.standard_code,
  skillTags: json(r.skill_tags, [] as string[]),
  difficulty: r.difficulty,
  irtB: r.irt_b,
  targetTimeSec: r.target_time_sec,
  format: r.format,
  stem: r.stem,
  choices: json<Choice[] | null>(r.choices, null),
  answer: r.answer,
  solutionSteps: json(r.solution_steps, [] as string[]),
  source: { type: r.source_type, capturedAt: r.created_at, emphasisScore: r.emphasis_score },
  variantOf: r.variant_of,
  exposureCount: r.exposure_count,
  lastSeen: r.last_seen,
  nextDue: r.next_due,
});

export interface NewItem {
  subject: SubjectKey;
  unitId?: string | null;
  standardCode?: string | null;
  skillTags?: string[];
  difficulty: Item['difficulty'];
  targetTimeSec: number;
  format: ItemFormat;
  stem: string;
  choices?: Choice[] | null;
  answer: string;
  solutionSteps?: string[];
  sourceType: Item['source']['type'];
  sourceCaptureId?: string | null;
  emphasisScore?: number;
  variantOf?: string | null;
  /** 수학은 verify_variant.py 를 통과해야 true. 기본값 false로 두면 출제되지 않는다 */
  verified?: boolean;
  curriculumVer?: Item['curriculumVer'];
  textbookIsbn?: string | null;
}

export async function insertItems(items: NewItem[]): Promise<string[]> {
  const ids: string[] = [];
  await tx(async (h) => {
    for (const it of items) {
      const id = uid('item');
      ids.push(id);
      await h.runAsync(
        `INSERT INTO item(id, subject, unit_id, curriculum_ver, textbook_isbn, standard_code, skill_tags,
                          difficulty, irt_b, target_time_sec, format, stem, choices, answer, solution_steps,
                          source_type, source_capture_id, emphasis_score, variant_of, verified,
                          exposure_count, last_seen, next_due, review_stage, created_at)
         VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?,?,?,?,?,?,?,?,0,NULL,NULL,0,?)`,
        [
          id,
          it.subject,
          it.unitId ?? null,
          it.curriculumVer ?? '2022개정',
          it.textbookIsbn ?? null,
          it.standardCode ?? null,
          JSON.stringify(it.skillTags ?? []),
          it.difficulty,
          it.targetTimeSec,
          it.format,
          it.stem,
          it.choices ? JSON.stringify(it.choices) : null,
          it.answer,
          JSON.stringify(it.solutionSteps ?? []),
          it.sourceType,
          it.sourceCaptureId ?? null,
          it.emphasisScore ?? 0,
          it.variantOf ?? null,
          // 수학이 아니면 검증 개념이 없으므로 통과로 둔다 (CLAUDE.md 규칙 3은 수학 대상).
          // 수학은 verify_variant.py 를 통과했다고 명시하지 않는 한 0 — 0이면 출제되지 않는다.
          (it.verified ?? it.subject !== 'math') ? 1 : 0,
          nowIso(),
        ],
      );
    }
  });
  return ids;
}

export async function itemPool(subject: SubjectKey): Promise<PoolItem[]> {
  const rows = await all<ItemRow>('SELECT * FROM item WHERE subject = ?', [subject]);
  return rows.map((r) => ({
    id: r.id,
    subject: r.subject,
    standardCode: r.standard_code,
    difficulty: r.difficulty,
    format: r.format,
    targetTimeSec: r.target_time_sec,
    emphasisScore: r.emphasis_score,
    exposureCount: r.exposure_count,
    reviewStage: r.review_stage,
    nextDue: r.next_due,
    createdAt: r.created_at,
    scope: scopeOfSource(r.source_type),
    verified: r.verified === 1,
  }));
}

export async function getItems(ids: string[]): Promise<Item[]> {
  if (!ids.length) return [];
  const marks = ids.map(() => '?').join(',');
  const rows = await all<ItemRow>('SELECT * FROM item WHERE id IN (' + marks + ')', ids);
  const byId = new Map(rows.map((r) => [r.id, toItem(r)]));
  return ids.map((id) => byId.get(id)).filter((i): i is Item => !!i); // 계획 순서를 지킨다
}

/** 단계 진행 판정용 응답 — 난이도와 정오답만 (SPEC 1.5) */
export const progressAttempts = (subject: SubjectKey, limit = 200) =>
  all<{ difficulty: Item['difficulty']; correct: number; answered_at: string }>(
    `SELECT i.difficulty, a.correct, a.answered_at
       FROM attempt a JOIN item i ON i.id = a.item_id
      WHERE i.subject = ?
      ORDER BY a.answered_at DESC
      LIMIT ?`,
    [subject, limit],
  );

/** 공통/내 자료별 보유량. 홈에서 "유인물을 찍어야 열린다"를 말해주는 데 쓴다 */
export const countByScope = async (subject: SubjectKey) => {
  const rows = await all<{ source_type: string; difficulty: string; n: number }>(
    'SELECT source_type, difficulty, COUNT(*) AS n FROM item WHERE subject = ? GROUP BY source_type, difficulty',
    [subject],
  );
  const out = { common: 0, mine: 0, basic: 0, applied: 0, advanced: 0 };
  for (const r of rows) {
    out[scopeOfSource(r.source_type)] += r.n;
    if (r.difficulty in out) out[r.difficulty as 'basic' | 'applied' | 'advanced'] += r.n;
  }
  return out;
};

/** 오답 클리닉 대상 수 — 틀린 이력이 있고 아직 1단계로 되돌아가 있는 문항 */
export const countClinicItems = async (subject: SubjectKey): Promise<number> => {
  const row = await one<{ n: number }>(
    'SELECT COUNT(*) AS n FROM item WHERE subject = ? AND review_stage = 0 AND next_due IS NOT NULL',
    [subject],
  );
  return row?.n ?? 0;
};

export async function countItems(subject: SubjectKey): Promise<{ total: number; byFormat: Record<string, number> }> {
  const rows = await all<{ format: ItemFormat; n: number }>(
    'SELECT format, COUNT(*) AS n FROM item WHERE subject = ? GROUP BY format',
    [subject],
  );
  const byFormat: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    byFormat[r.format] = r.n;
    total += r.n;
  }
  return { total, byFormat };
}

/* ═══════════════ 세션 · 응답 ═══════════════ */

export interface SessionRow {
  id: string;
  date: string;
  subject: SubjectKey;
  budget_sec: number;
  plan: string;
  exam_mode: number;
  completed_at: string | null;
}

export async function createSession(s: {
  date: string;
  subject: SubjectKey;
  budgetSec: number;
  plan: unknown;
  examMode: boolean;
}): Promise<string> {
  const id = uid('ses');
  await run('INSERT INTO session(id, date, subject, budget_sec, plan, exam_mode, completed_at) VALUES (?,?,?,?,?,?,NULL)', [
    id,
    s.date,
    s.subject,
    s.budgetSec,
    JSON.stringify(s.plan),
    s.examMode ? 1 : 0,
  ]);
  return id;
}

export const completeSession = (id: string) =>
  run('UPDATE session SET completed_at = ? WHERE id = ?', [nowIso(), id]);

export const findSession = (date: string, subject: SubjectKey) =>
  one<SessionRow>('SELECT * FROM session WHERE date = ? AND subject = ? ORDER BY rowid DESC LIMIT 1', [date, subject]);

export const sessionsBetween = (from: string, to: string) =>
  all<SessionRow>('SELECT * FROM session WHERE date BETWEEN ? AND ? ORDER BY date', [from, to]);

/**
 * 응답 기록 + 간격반복 갱신 + 노출 카운트를 한 트랜잭션으로.
 * 셋 중 하나만 반영되면 스케줄이 틀어진다.
 */
export async function recordAttempt(a: {
  sessionId: string | null;
  itemId: string;
  correct: boolean;
  chosenChoiceId: string | null;
  elapsedSec: number;
  cause: ErrorCause | null;
  today?: Date;
}): Promise<void> {
  const today = a.today ?? new Date();
  const row = await one<{ review_stage: number; next_due: string | null }>(
    'SELECT review_stage, next_due FROM item WHERE id = ?',
    [a.itemId],
  );
  const next = nextReview(
    { reviewStage: row?.review_stage ?? 0, nextDue: row?.next_due ?? null },
    a.correct,
    today,
  );

  await tx(async (h) => {
    await h.runAsync(
      `INSERT INTO attempt(id, session_id, item_id, answered_at, correct, chosen_choice_id, elapsed_sec, cause, review_stage)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        uid('att'),
        a.sessionId,
        a.itemId,
        nowIso(),
        a.correct ? 1 : 0,
        a.chosenChoiceId,
        a.elapsedSec,
        a.cause,
        next.reviewStage,
      ],
    );
    await h.runAsync(
      'UPDATE item SET exposure_count = exposure_count + 1, last_seen = ?, next_due = ?, review_stage = ? WHERE id = ?',
      [ymd(today), next.nextDue, next.reviewStage, a.itemId],
    );
  });
}

interface AttemptRow {
  id: string;
  session_id: string | null;
  item_id: string;
  answered_at: string;
  correct: number;
  chosen_choice_id: string | null;
  elapsed_sec: number;
  cause: ErrorCause | null;
  review_stage: number;
}

const toAttempt = (r: AttemptRow): Attempt => ({
  id: r.id,
  itemId: r.item_id,
  answeredAt: r.answered_at,
  correct: r.correct === 1,
  chosenChoiceId: r.chosen_choice_id,
  elapsedSec: r.elapsed_sec,
  cause: r.cause,
  reviewStage: r.review_stage,
});

export const attemptsBetween = async (fromIso: string, toIso: string) =>
  (
    await all<AttemptRow>('SELECT * FROM attempt WHERE answered_at BETWEEN ? AND ? ORDER BY answered_at', [
      fromIso,
      toIso,
    ])
  ).map(toAttempt);

/** 같은 성취기준의 최근 응답. 오답 원인 분류에 쓰인다. */
export const recentAttemptsOnStandard = async (standardCode: string, limit = 5) =>
  (
    await all<AttemptRow>(
      `SELECT a.* FROM attempt a JOIN item i ON i.id = a.item_id
        WHERE i.standard_code = ? ORDER BY a.answered_at DESC LIMIT ?`,
      [standardCode, limit],
    )
  ).map(toAttempt);

export const attemptsBySubjectStandard = () =>
  all<{ standard_code: string; subject: SubjectKey; correct: number; answered_at: string; elapsed_sec: number }>(
    `SELECT i.standard_code, i.subject, a.correct, a.answered_at, a.elapsed_sec
       FROM attempt a JOIN item i ON i.id = a.item_id
      WHERE i.standard_code IS NOT NULL
      ORDER BY a.answered_at DESC`,
  );

/* ═══════════════ 숙달도 ═══════════════ */

export async function upsertMastery(rows: Array<{ standardCode: string; subject: SubjectKey; score: number; attempts: number }>) {
  await tx(async (h) => {
    for (const r of rows) {
      await h.runAsync(
        `INSERT INTO mastery(standard_code, subject, score, attempts, updated_at) VALUES (?,?,?,?,?)
         ON CONFLICT(standard_code) DO UPDATE SET score = excluded.score, attempts = excluded.attempts, updated_at = excluded.updated_at`,
        [r.standardCode, r.subject, r.score, r.attempts, nowIso()],
      );
    }
  });
}

export const listMastery = () =>
  all<{ standard_code: string; subject: SubjectKey; score: number; attempts: number; updated_at: string }>(
    'SELECT * FROM mastery ORDER BY score ASC',
  );

export async function masteryMap(): Promise<Record<string, number>> {
  const rows = await listMastery();
  return Object.fromEntries(rows.map((r) => [r.standard_code, r.score]));
}

/* ═══════════════ 시험 일정 ═══════════════ */

export interface ExamRow {
  id: string;
  kind: 'midterm' | 'final';
  term: string;
  date: string;
  scope: string;
  source_doc: string | null;
}

export const nextExam = (today: string) =>
  one<ExamRow>('SELECT * FROM exam WHERE date >= ? ORDER BY date ASC LIMIT 1', [today]);

export const upsertExam = (e: { id?: string; kind: 'midterm' | 'final'; term: string; date: string }) =>
  run('INSERT INTO exam(id, kind, term, date, scope, source_doc) VALUES (?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET date = excluded.date', [
    e.id ?? uid('exam'),
    e.kind,
    e.term,
    e.date,
    '[]',
  ]);

export const deleteExam = (id: string) => run('DELETE FROM exam WHERE id = ?', [id]);

/* ═══════════════ 단원 ═══════════════ */

export interface UnitRow {
  id: string;
  subject: SubjectKey;
  path: string;
  standard_code: string | null;
  curriculum_ver: string;
  order_no: number;
}

export const listUnits = (subject: SubjectKey) =>
  all<UnitRow>('SELECT * FROM unit WHERE subject = ? ORDER BY order_no', [subject]);

export const unitPath = (r: UnitRow): string[] => json(r.path, [] as string[]);

/* ═══════════════ 해설 근거 ═══════════════ */

/**
 * 그 문항의 해설을 쓸 때 **근거로 쓸 수 있는** 개념 문장.
 *
 * AI 해설이 이 밖의 사실을 만들지 못하게 하는 울타리다 (CLAUDE.md 규칙 4의 정신).
 * 같은 단원 카드를 먼저 주고, 단원이 없는 문항은 같은 과목에서 채운다.
 * 근거가 하나도 없으면 해설을 만들지 않는다.
 */
export async function groundingSentences(
  subject: SubjectKey,
  unitId: string | null,
  limit = 12,
): Promise<string[]> {
  const rows = unitId
    ? await all<{ text: string }>(
        'SELECT text FROM concept_card WHERE unit_id = ? ORDER BY emphasis_score DESC LIMIT ?',
        [unitId, limit],
      )
    : [];
  if (rows.length) return rows.map((r) => r.text);

  const fallback = await all<{ text: string }>(
    'SELECT text FROM concept_card WHERE subject = ? ORDER BY emphasis_score DESC LIMIT ?',
    [subject, limit],
  );
  return fallback.map((r) => r.text);
}
