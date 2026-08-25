/** 도메인 타입. DB 스키마(db/schema.sql)와 1:1로 대응한다. */

export type SubjectKey = 'korean' | 'math' | 'english' | 'social' | 'science';

export type Difficulty = 'basic' | 'applied' | 'advanced';

export type ItemFormat = 'blank' | 'mc_correct' | 'mc_incorrect' | 'short' | 'step';

export type SourceType = 'handout' | 'notebook' | 'textbook' | 'workbook' | 'past_exam';

export type DistractorRule =
  | 'concept_confusion'
  | 'scope_error'
  | 'causal_reversal'
  | 'numeric_distortion'
  | 'partial_truth'
  // 수학 전용
  | 'sign_error'
  | 'order_error'
  | 'reciprocal_error'
  | 'off_by_one';

export type ErrorCause = 'concept_gap' | 'calc_slip' | 'misread' | 'careless' | 'timeout';

export type SessionStage = 'concept' | 'basic' | 'applied' | 'advanced';

/**
 * 자료의 출처 구분. 세션 진행 순서를 가르는 축이다 (SPEC 1).
 *
 * - `common` — 교과서·문제집·기출. 앱이 기본으로 들고 있거나 사용자가 받아서 올린 것.
 * - `mine`   — 직접 찍은 필기와 나눠받은 유인물. "오늘 배운 것"이 여기 들어온다.
 *
 * ⚠ common 이라고 해서 코드가 웹에서 긁어오지 않는다 (CLAUDE.md 규칙 1).
 *   사용자가 직접 받아 올린 파일과 앱 내장 자료만이 여기 들어온다.
 */
export type SourceScope = 'common' | 'mine';

/**
 * 세션 진행 단계. 기초는 "공통 → 내 자료" 순서로 두 번 돈다.
 *
 *   공통 개념 → 공통 문제 → 내 자료 개념 → 내 자료 문제   … 여기까지가 기초
 *   → (기초 통과) 응용 → (응용 통과) 심화
 */
export type SessionPhase =
  | 'common_concept'
  | 'common_basic'
  | 'mine_concept'
  | 'mine_basic'
  | 'applied'
  | 'advanced';

/** 개념 카드 — 캡처에서 추출된 개념 1개 단위 */
export interface ConceptCard {
  id: string;
  subject: SubjectKey;
  unitPath: string[];
  standardCode: string | null; // NCIC 성취기준 코드 (예: '9수01-04')
  text: string;
  /** 빈칸 후보의 문자 인덱스 범위. 우선순위 순으로 정렬 */
  blankCandidates: Array<{ start: number; end: number; kind: 'term' | 'number' | 'connective' | 'morpheme' }>;
  sourceCaptureId: string;
  emphasisScore: number; // 0~1
}

export interface Choice {
  id: string;
  text: string;
  /** 오답인 경우 어떤 규칙으로 만들어졌는지. 오답 원인 분류에 쓰인다 */
  distractorRule?: DistractorRule;
  /** 참 진술의 원문 근거. 없으면 선택지로 쓸 수 없다 (CLAUDE.md 규칙 4) */
  sourceSpan?: { captureId: string; start: number; end: number };
  /**
   * 이 선택지를 고른 아이에게 보여줄 해설.
   *
   * 전에는 `solutionSteps[선택지 index]` 로 위치를 맞췄는데, 그 규약을 지키는 건
   * 파이프라인이 만든 문항뿐이었다. 선생님이 직접 쓴 문항은 solutionSteps 가
   * 선택지별 해설이 아니라 일반 풀이라, 아이가 ②를 고르면 ③의 해설이 떴다
   * (5과목 42문항 전부). 위치로 짝을 맞추는 구조를 없애고 선택지에 직접 붙인다.
   */
  explanation?: string;
}

export interface Item {
  id: string;
  subject: SubjectKey;
  curriculumVer: '2015개정' | '2022개정';
  textbookIsbn: string | null;
  /** 해설 근거를 이 단원 개념카드에서 고른다 (repo.groundingSentences) */
  unitId: string | null;
  unitPath: string[];
  standardCode: string | null;
  skillTags: string[];
  difficulty: Difficulty;
  /** 누적 응답으로 갱신되는 난이도 추정치 (IRT b). 초기값 0 */
  irtB: number;
  /** 세션 타임박스 계산의 기준 (초) */
  targetTimeSec: number;
  format: ItemFormat;
  stem: string; // 발문. LaTeX는 $...$로 감싼다
  choices: Choice[] | null;
  answer: string;
  solutionSteps: string[];
  source: {
    type: SourceType;
    capturedAt: string; // ISO date
    emphasisScore: number;
  };
  /** 수학 변형 문항인 경우 원본 템플릿 id */
  variantOf: string | null;
  exposureCount: number;
  lastSeen: string | null;
  nextDue: string | null;
}

/** 수학 변형 템플릿 */
export interface Template {
  id: string;
  subject: 'math';
  /** LaTeX 패턴. 파라미터는 {a}, {b} 형태로 표기 */
  pattern: string;
  params: Record<string, { range: [number, number]; exclude?: number[] }>;
  /** SymPy가 평가할 파이썬 표현식. 전부 참이어야 통과 */
  constraints: string[];
  difficultyAxes: Record<Difficulty, string>;
  distractorRules: DistractorRule[];
}

/** 캡처 1건 (유인물 1장 또는 필기 1페이지) */
export interface Capture {
  id: string;
  subject: SubjectKey;
  sourceType: SourceType;
  localUri: string; // 원본은 기기 로컬에만. DB에 바이너리를 넣지 않는다
  capturedAt: string;
  ocrText: string | null;
  ocrConfidence: number | null; // < 0.85면 검수 큐로
  emphasisRegions: Array<{ x: number; y: number; w: number; h: number; kind: 'highlight' | 'star' | 'underline' }>;
  status: 'pending' | 'ocr_done' | 'needs_review' | 'ingested';
}

/** 문항 1개 응답 로그 */
export interface Attempt {
  id: string;
  itemId: string;
  answeredAt: string;
  correct: boolean;
  chosenChoiceId: string | null;
  elapsedSec: number;
  cause: ErrorCause | null; // 오답일 때만
  /** 간격반복 단계 인덱스 (REVIEW_INTERVALS의 index) */
  reviewStage: number;
}

/** 하루치 세션 계획 */
export interface SessionPlan {
  date: string;
  subject: SubjectKey;
  budgetSec: number;
  stages: Array<{
    phase: SessionPhase;
    stage: SessionStage;
    scope: SourceScope | null;
    budgetSec: number;
    itemIds: string[];
    conceptCardIds?: string[];
  }>;
}

/** 성취기준별 숙달도 */
export interface Mastery {
  standardCode: string;
  subject: SubjectKey;
  score: number; // 0~100
  attempts: number;
  updatedAt: string;
}

/** 단원별 출제 예상 (시험대비 모드) */
export interface UnitForecast {
  unitPath: string[];
  subject: SubjectKey;
  hoursWeight: number; // 수업 시수 비중 0~1
  noteDensity: number; // 필기 밀도 0~1
  emphasisScore: number; // 강조 점수 0~1
  pastExamFreq: number; // 기출 빈도 0~1 (자료 없으면 0)
  probability: number; // 가중합 결과 0~1
  mastery: number; // 0~100
}

/* ═══════════════ 학부모 리포트 (SPEC 11) ═══════════════ */

export type ReportChannel = 'email' | 'kakao_self' | 'telegram';
export type ReportKind = 'weekly' | 'exam_prep' | 'exam_result' | 'alert';

export interface Guardian {
  id: string;
  label: string; // '엄마', '아빠'
  email: string | null;
  /** 카카오는 "나에게 보내기"만 자동 발송 가능하므로 보호자 본인 토큰이 필요하다 */
  kakaoRefreshToken: string | null;
  kakaoConnectedAt: string | null;
  telegramChatId: string | null;
  channels: ReportChannel[];
  alertsEnabled: boolean;
}

export interface DeliveryLog {
  id: string;
  reportId: string;
  guardianId: string;
  channel: ReportChannel;
  target: string;
  ok: boolean;
  error: string | null;
  attempt: number;
  sentAt: string;
}

/* ═══════════════ 시험지 분석 (SPEC 12) ═══════════════ */

export type PaperScope = 'school' | 'benchmark';

export interface Paper {
  id: string;
  scope: PaperScope;
  schoolName: string | null;
  subject: SubjectKey;
  term: string;
  examKind: 'midterm' | 'final';
  textbookIsbn: string | null;
  totalPoints: number | null;
  /** 원본은 기기 로컬에만 */
  localUri: string | null;
  uploadedAt: string;
}
