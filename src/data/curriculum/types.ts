/**
 * 과목 교육과정 모듈의 계약 (교무부 공용)
 *
 * 과목 선생님 에이전트는 각자 `curriculum/<subject>.ts` 하나만 소유하고,
 * 이 타입에 맞는 객체 하나를 export 한다. 서로의 파일을 열지 않으므로
 * 5과목이 동시에 작업해도 충돌하지 않는다.
 *
 * 시드 드라이버(`src/data/seed.ts`)는 과목을 모른다. 여기 있는 계약만 안다.
 *
 * ⚠ 이 파일은 공용이다. 과목 선생님은 여기를 고치지 않는다.
 *   계약을 바꿔야 하면 교무부장에게 올린다.
 */
import type { Difficulty, DistractorRule, Item, ItemFormat, SubjectKey } from '../../types';

/** 4지선다 선택지 원안 */
export interface AuthoredChoice {
  text: string;
  /**
   * 참 진술이면 근거가 되는 개념 문장. **글자 하나까지 정확히** 같아야 한다.
   * 시드가 이 문장의 실제 위치를 찾아 sourceSpan 을 채운다.
   * 못 찾으면 그 문항은 통째로 버려진다 (CLAUDE.md 규칙 4).
   */
  fromConcept?: string;
  /** 오답이면 어떤 규칙으로 훼손했는지 (SPEC 3.2) */
  rule?: DistractorRule;
  /**
   * **이 선택지를 고른 아이에게** 보여줄 한 줄.
   *
   * `solutionSteps` 는 "왜 답이 답인지"를 적는 곳이고, 여기는 "네가 고른 게 왜 아닌지"다.
   * 아이는 자기가 고른 것에 대한 설명을 읽어야 다음에 안 틀린다.
   * 비워 두면 화면이 일반 풀이로 내려간다 — 그 선택지의 해설인 척하지는 않는다.
   */
  explanation?: string;
}

/** 직접 작성한 응용·심화 문항 */
export interface AuthoredItem {
  /** 어느 단원인지 — `CurriculumUnit.order` 를 가리킨다 */
  unitOrder: number;
  difficulty: Extract<Difficulty, 'applied' | 'advanced'>;
  format: ItemFormat;
  stem: string;
  /** mc_* 전용. 정답은 answerIndex 로 지목한다 */
  choices?: AuthoredChoice[];
  answerIndex?: number;
  /** short/step 전용 */
  answer?: string;
  solutionSteps: string[];
  targetTimeSec: number;
  skillTags: string[];
  /**
   * 수학 변형 문항 전용. scripts/verify_variant.py 를 통과했다는 표시.
   * 이 값이 true 가 아니면 수학 문항은 세션에 나오지 않는다 (CLAUDE.md 규칙 3).
   * 사람이 손으로 켜는 값이 아니라 검증 스크립트가 켜 주는 값이다.
   */
  verified?: boolean;

  /**
   * 수학 전용. 이 문항의 참·거짓이 **무엇에 달려 있는지**.
   *
   * - `'computed'` (기본값) — 답이 계산 결과다. SymPy 검증을 통과해야 출제된다 (규칙 3).
   *   규칙 3이 막으려는 것은 LLM이 지어낸 숫자다.
   * - `'concept'` — `소수의 정의로 옳은 것은?` 처럼 계산이 없어 SymPy가 풀 식이 없다.
   *   이런 문항은 규칙 3이 아니라 **규칙 4가 관문 역할을 한다**: 모든 선택지가
   *   인용된 개념 문장(`fromConcept`)이거나 밝혀진 훼손(`rule`)이어야 하고,
   *   근거 문장이 하나도 없으면 적재되지 않는다.
   *
   * 생략하면 `'computed'` — **침묵은 "검증받아야 한다"는 뜻이다.** 안전한 쪽이 기본값이다.
   */
  truthBasis?: 'computed' | 'concept';
}

/**
 * 수학 계산 문항의 원본 (SPEC 4, `scripts/verify_variant.py`).
 *
 * 수학 기초는 용어 괄호넣기가 아니라 **계산 문제**여야 한다. `항` 을 빈칸으로 뚫는 건
 * 수학을 배우는 방식이 아니다. 그래서 수학만 템플릿에서 문항을 뽑는다.
 *
 * 숫자는 사람이 적지 않는다. 파라미터 범위와 제약을 적으면 SymPy 가 값을 뽑고,
 * **직접 풀어서** 답과 풀이 단계를 만든다 (규칙 3). 통과 못 한 것은 앱에 실리지 않는다.
 */
export interface MathTemplate {
  id: string;
  /** 어느 단원인지 — `CurriculumUnit.order` */
  unitOrder: number;
  /** 발문에 보일 식. 파라미터는 `{a}` 꼴 */
  pattern: string;
  /** SymPy 가 계산할 식. 예: `Eq(a*x + b, c)` */
  expression: string;
  /** 구할 미지수. 예: `x` */
  solveFor: string;
  params: Record<string, { range: [number, number]; exclude?: number[] }>;
  /** 전부 참이어야 통과. 분모 0·분수해 배제 등 */
  constraints?: string[];
  difficulty: 'basic' | 'applied' | 'advanced';
  /**
   * 풀이 과정. 한 줄에 한 단계.
   *
   * **답만 주면 아이는 왜 그렇게 되는지 모른다.** 이항·정리·나누기를 단계로 보여준다.
   * `{a}` 같은 파라미터와 `{answer}` 를 쓸 수 있다.
   */
  solutionTemplate: string[];
  /** 이 템플릿에서 몇 문항을 뽑을지 */
  samples?: number;
}

export interface CurriculumUnit {
  /** 대단원 → 소단원 */
  path: string[];
  /** NCIC 성취기준 코드. 실제 코드를 받기 전까지는 자리표시자를 쓴다 */
  standardCode: string;
  /** 1부터. 과목 안에서 유일해야 한다 (단원 id 가 여기서 나온다) */
  order: number;
  /**
   * 개념 문장. 교과서 원문을 옮겨 적지 않는다 (규칙 2).
   * 표준 교육과정이 다루는 사실을 우리 문장으로 새로 쓴다.
   *
   * 괄호넣기가 여기서 자동으로 만들어지므로, 한 문장에 개념 하나만 담는다.
   */
  concepts: string[];

  /**
   * 수학 전용 — 개념의 **공식 표현**.
   *
   * 수학에서 정의는 말이 아니라 식이다. `일차방정식은 …인 방정식이다` 만 있으면
   * 아이는 그 말을 외우고도 식을 못 세운다. 개념카드에 식을 같이 보여준다.
   *
   * `concepts[i]` 와 같은 순서로 짝지어진다. 식이 없는 개념은 빈 문자열.
   */
  formulas?: string[];
}

export interface SubjectCurriculum {
  subject: SubjectKey;
  /** 주당 수업 시수 — 출제확률 가중치에 쓰인다 (SPEC 7.2) */
  weeklyHours: number;
  /** 교육과정 버전 */
  curriculumVer: Item['curriculumVer'];
  units: CurriculumUnit[];
  /** 기초를 통과했을 때 열릴 응용·심화 문항 */
  authored: AuthoredItem[];
  /**
   * 수학 전용 — 계산 문항 템플릿 (SPEC 4).
   *
   * 여기 적힌 것은 **원본**이다. 앱이 쓰는 것은 이걸 SymPy 로 돌려 나온
   * `curriculum/math.verified.json` 이다. 템플릿을 고치면 `npm run build:math` 를 다시 돌린다.
   */
  templates?: MathTemplate[];
}
