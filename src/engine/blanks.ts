/**
 * 괄호 넣기 — 빈칸 선정 (SPEC 3.1)
 *
 * 무작위 마스킹 금지. "~이다"를 지우면 학습 효과가 0이다.
 * 우선순위: 1) 전문용어·고유명사  2) 수치·연도·조건  3) 인과 접속어  4) 문법 형태소
 *
 * 이 모듈은 순수 함수만 둔다. DB·네트워크를 부르지 않는다.
 */
import type { SubjectKey } from '../types';
import { hasFinalConsonant } from './josa';

export type BlankKind = 'term' | 'number' | 'connective' | 'morpheme';

export interface BlankCandidate {
  start: number;
  end: number;
  kind: BlankKind;
  /** 0~1. 같은 kind 안에서의 우선순위 */
  score: number;
  /** 왜 이 자리가 뽑혔는지. 검수 큐에서 사람이 판단할 근거 */
  reason: string;
}

/* ─────────────────── kind별 기본 가중치 ─────────────────── */

const KIND_WEIGHT: Record<BlankKind, number> = {
  term: 1.0,
  number: 0.8,
  connective: 0.6,
  morpheme: 0.4,
};

/**
 * 국어는 형태소(조사·어미)가 실제 출제 대상이라 순위를 올린다.
 *
 * **영어는 아예 만들지 않는다** (findBlankCandidates 참고). 영어 개념 문장은 설명이
 * 한국어일 뿐 학습 대상은 영어다 (`주어가 3인칭 단수일 때 일반동사에는 -s 를 붙인다`).
 * 여기서 `가`·`는`을 지우면 영어를 하나도 묻지 않는 문제가 된다.
 * 두 과목을 "형태소 과목"으로 묶어 둔 것이 원인이었다.
 */
const SUBJECT_KIND_BOOST: Partial<Record<SubjectKey, Partial<Record<BlankKind, number>>>> = {
  korean: { morpheme: 0.5, term: -0.1 },
};

/* ─────────────────── 1. 전문 용어 ─────────────────── */

/**
 * 교과서·유인물에서 용어를 정의하는 문형.
 * "…를 X라고 한다" 의 X가 그 문장이 가르치려는 바로 그 단어다.
 */
const DEFINITION_PATTERNS: Array<{ re: RegExp; group: number; reason: string }> = [
  // "…라고 하며" 를 빠뜨리면 안 된다. 교과서가 문장을 잇는 가장 흔한 방식이고,
  // 놓치면 그 문장은 빈칸 후보가 0개가 되어 문제로 만들어지지 않는다.
  { re: /([가-힣A-Za-z0-9·\s]{2,20}?)\s*(?:이)?라고\s*(?:한다|하며|하고|부른다|부르며)/g, group: 1, reason: '정의문의 피정의어' },
  { re: /([가-힣A-Za-z0-9·\s]{2,20}?)\s*(?:이)?라\s*(?:한다|하며|부른다)/g, group: 1, reason: '정의문의 피정의어' },
  { re: /([가-힣A-Za-z0-9·]{2,20})\s*(?:이)?란(?=\s|$)/g, group: 1, reason: '정의문의 주제어' },
  { re: /([가-힣A-Za-z0-9·]{2,20})\s*:\s*/g, group: 1, reason: '용어 표제' },
];

/** 과학·사회 용어의 꼬리. 이걸로 끝나면 전문용어일 확률이 높다. */
const TERM_SUFFIX = [
  '현상', '작용', '반응', '법칙', '원리', '에너지', '운동', '구조', '기관', '조직', '세포',
  '분자', '원자', '이온', '화합물', '물질', '농도', '밀도', '압력', '온도', '전류', '전압',
  '저항', '자기장', '중력', '마찰력', '부력', '용해도', '증발', '응결', '풍화', '퇴적',
  '제도', '정책', '문화', '사회', '경제', '기후', '지형', '인구', '도시', '산업', '무역',
];

/** 지워도 학습이 안 되는 말. 절대 빈칸으로 쓰지 않는다. */
const STOPWORDS = new Set([
  '이다', '있다', '없다', '한다', '된다', '같다', '많다', '적다', '크다', '작다',
  '그것', '이것', '저것', '경우', '때문', '사용', '이용', '발생', '가지', '통해',
  '위해', '대해', '따라', '이런', '그런', '모든', '어떤', '다음', '다른', '여러',
]);

const JOSA = /(은|는|이|가|을|를|와|과|의|에|에서|으로|로|도|만|부터|까지|보다|처럼|에게|한테|이라고|라고|이란|란)$/;

/**
 * 절이 끝나는 어미. 여기까지가 수식절이고 그 뒤가 피정의어다.
 *
 * 조사만 봐서는 `주어 자리에 쓰이면 명사적 용법` 처럼 어미로 이어진 절을 못 자른다 —
 * `쓰이면` 이 통째로 정답에 딸려 들어갔다.
 */
const CLAUSE_END = /(면|고|며|여|아서|어서|해서|지만|는데|으나|나|자|듯|처럼|같이)$/;

/**
 * 피정의어의 시작을 알리는 조사. `의` 는 일부러 뺐다.
 *
 * `의` 를 넣으면 `유의 관계`·`반의 관계` 의 앞 어절이 조사로 잘려 정답이
 * `관계` 가 된다 — 아무것도 묻지 않는 문항이다. 관형격 `의` 는 뒤가 피정의어인
 * 경우와 용어 내부인 경우가 섞여 있어 경계로 쓸 수 없다.
 */
const JOSA_BOUNDARY = /(은|는|이|가|을|를|와|과|에|에서|으로|로|도|만|부터|까지|보다|처럼|에게|한테)$/;

/**
 * 정의문의 `이라고` 에서 조사 쪽 `이` 를 떼어낸다.
 *
 * 패턴이 `(?:이)?라고` 로 이 를 선택 처리해 두었지만, 앞 그룹이 최소 2글자를
 * 요구해서 한 글자 용어에서는 `이` 까지 끌고 들어온다:
 *   `수나 문자의 곱으로만 이루어진 식을 항이라고 한다.` → 정답이 `항이`
 * 아이가 `항` 이라고 쓰면 틀렸다는 말을 듣는다.
 *
 * 한국어 규칙으로 가른다 — 받침이 있으면 `이라고`, 없으면 `라고` 다.
 * 그래서 `이` 앞 글자에 받침이 있을 때만 뗀다. `종이라고` 의 `종이` 는
 * 종(ㅇ 받침) + 이라고 이므로 같은 규칙으로 `종` 이 된다. 이 경우는
 * 실제 용어가 `종이` 일 수도 있어 애매하지만, 정의문에서 훨씬 흔한 쪽을 택한다.
 */
function stripDefinitionYi(captured: string): string {
  if (!captured.endsWith('이')) return captured;
  const stem = captured.slice(0, -1);
  if (!stem) return captured;
  return hasFinalConsonant(stem) === true ? stem : captured;
}

/**
 * 정의문에서 잡은 덩어리 중 **피정의어만** 남긴다.
 *
 * 마지막 두 어절까지 보는 이유는 `내적 작용` 같은 두 어절 용어를 살리기 위해서다.
 * 그런데 그러면 앞 어절까지 딸려 온다:
 *   `…곱으로만 이루어진 식을 항이라고 한다.` → `식을 항`
 * 조사로 끝나는 앞 어절은 정의 대상이 아니라 문장의 다른 성분이다. 떼어낸다.
 */
export function definedTerm(trimmed: string): string {
  const words = trimmed.split(/\s+/);
  if (words.length < 2) return trimmed;

  // 조사로 끝나는 어절이 나오면 거기가 경계다. `…움직이는 것을 등속 직선 운동`
  // 에서 `것을` 뒤가 피정의어다. 전에는 마지막 두 어절만 봐서 세 어절 용어가
  // `직선 운동` 으로 잘렸다 — 잘린 조각이 힌트가 되면 제대로 된 용어를 눌러 버린다.
  let start = 0;
  for (let i = words.length - 2; i >= 0; i -= 1) {
    // 조사인지 용어의 일부인지는 **어절 길이가 아니라 남는 어간**으로 가른다.
    //   `식을` → 어간 `식` (1글자) 이지만 `식` 은 명사다 → 조사가 맞다
    //   `유의` → 어간 `유` (1글자), 그런데 `유의` 는 통째로 용어의 앞부분이다
    // 둘을 길이로는 못 가른다. 그래서 **한 글자짜리 조사(`의`)는 경계로 보지 않는다** —
    // `유의 관계`·`반의 관계` 가 `관계` 로 잘려 아무것도 안 묻는 문항이 됐다.
    // 두 글자 이상 조사(`을`, `를`, `에서`…)만 경계로 쓴다. `의` 는 관형격이라
    // 뒤가 피정의어인 경우와 용어 내부인 경우가 섞여 신뢰할 수 없다.
    const w = words[i];
    if (JOSA_BOUNDARY.test(w) || CLAUSE_END.test(w)) {
      start = i + 1;
      break;
    }
  }

  // 용어가 지나치게 길면 문장을 통째로 집은 것이다. 뒤 세 어절로 자른다.
  const picked = words.slice(start);
  return (picked.length > 3 ? picked.slice(-3) : picked).join(' ');
}

function stripJosa(word: string): string {
  const m = word.match(JOSA);
  if (!m) return word;
  const stem = word.slice(0, word.length - m[0].length);
  return stem.length >= 2 ? stem : word;
}

function findTerms(text: string, hints: string[]): BlankCandidate[] {
  const out: BlankCandidate[] = [];
  const seen = new Set<string>();

  /**
   * `minLen` 기본값이 2인 이유는 한 글자 조각이 대개 쓰레기이기 때문이다.
   * 다만 정의문은 그 문장이 **대놓고 지목한** 용어라 한 글자여도 진짜다
   * (`…식을 항이라고 한다` 의 `항`). 그 경우만 1을 허용한다.
   */
  const push = (start: number, end: number, score: number, reason: string, minLen = 2) => {
    const raw = text.slice(start, end).trim();
    if (raw.length < minLen || raw.length > 20) return;
    if (STOPWORDS.has(raw)) return;
    const key = start + ':' + end;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ start, end, kind: 'term', score, reason });
  };

  // (a) 호출자가 넘긴 용어 사전 — 개념카드 추출 단계에서 확보한 것. 가장 신뢰도가 높다.
  for (const h of hints) {
    if (h.length < 2) continue;
    let from = 0;
    for (;;) {
      const i = text.indexOf(h, from);
      if (i < 0) break;
      push(i, i + h.length, 1.0, '개념카드 용어 사전');
      from = i + h.length;
    }
  }

  // (b) 정의문
  for (const { re, group, reason } of DEFINITION_PATTERNS) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const captured = m[group];
      if (!captured) continue;
      const trimmed = stripDefinitionYi(captured.trim());
      const offset = m.index + m[0].indexOf(trimmed);
      const word = stripJosa(definedTerm(trimmed));
      const wi = text.indexOf(word, offset);
      if (wi >= 0) push(wi, wi + word.length, 0.95, reason, 1);
    }
  }

  // (c) 용어 꼬리
  for (const suffix of TERM_SUFFIX) {
    let from = 0;
    for (;;) {
      const i = text.indexOf(suffix, from);
      if (i < 0) break;
      from = i + suffix.length;
      // 꼬리 앞의 한글 덩어리까지 포함해 하나의 용어로 잡는다
      let s = i;
      while (s > 0 && /[가-힣]/.test(text[s - 1])) s -= 1;
      if (i + suffix.length - s >= 3) push(s, i + suffix.length, 0.7, '전문용어 어미 -' + suffix);
    }
  }

  // (d) 괄호 안 원어·기호 표기 — 예: 광합성(photosynthesis)
  const paren = /([가-힣]{2,10})\s*\(\s*[A-Za-z][A-Za-z\s]{2,}\)/g;
  let p: RegExpExecArray | null;
  while ((p = paren.exec(text))) {
    push(p.index, p.index + p[1].length, 0.85, '원어 병기 용어');
  }

  return out;
}

/* ─────────────────── 2. 수치 · 연도 · 조건 ─────────────────── */

const UNIT = '년|월|일|℃|도|%|퍼센트|kg|g|mg|km|m|cm|mm|L|mL|N|J|W|V|A|Hz|초|분|시간|개|배|명|원|kPa|atm';
const NUMBER_RE = new RegExp('\\d+(?:\\.\\d+)?(?:\\s*(?:' + UNIT + '))?', 'g');

function findNumbers(text: string): BlankCandidate[] {
  const out: BlankCandidate[] = [];
  NUMBER_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = NUMBER_RE.exec(text))) {
    const raw = m[0];
    const hasUnit = /[^\d.\s]/.test(raw);
    const isYear = /^(1[89]|20)\d{2}\s*년?$/.test(raw);
    // 목록 번호("1.", "2)")는 내용이 아니다
    const before = text.slice(Math.max(0, m.index - 2), m.index);
    const after = text.slice(m.index + raw.length, m.index + raw.length + 1);
    if (!hasUnit && /^[.)]$/.test(after) && /^(^|\s)$/.test(before)) continue;

    out.push({
      start: m.index,
      end: m.index + raw.length,
      kind: 'number',
      score: isYear ? 0.95 : hasUnit ? 0.85 : 0.5,
      reason: isYear ? '연도' : hasUnit ? '단위를 가진 수치' : '수치',
    });
  }
  return out;
}

/* ─────────────────── 3. 인과 접속어 ─────────────────── */

/** 논리 구조를 묻는 자리. 여기를 비우면 문장의 뼈대를 이해했는지 드러난다. */
export const CONNECTIVES = [
  '따라서', '그러므로', '그래서', '왜냐하면', '때문에', '반면에', '반면', '하지만',
  '그러나', '그런데', '즉', '예를 들어', '이와 같이', '결과적으로', '이에 따라', '또한',
];

/** 서로 바꿔 넣으면 문장이 거짓이 되는 짝. 오답 선택지 생성이 여기서 나온다. */
export const CONNECTIVE_OPPOSITE: Record<string, string> = {
  따라서: '반면에',
  그러므로: '반면에',
  그래서: '하지만',
  왜냐하면: '그러므로',
  때문에: '그럼에도',
  반면에: '따라서',
  반면: '따라서',
  하지만: '그래서',
  그러나: '따라서',
  결과적으로: '처음에는',
  이에따라: '이와 무관하게',
};

function findConnectives(text: string): BlankCandidate[] {
  const out: BlankCandidate[] = [];
  for (const c of CONNECTIVES) {
    let from = 0;
    for (;;) {
      const i = text.indexOf(c, from);
      if (i < 0) break;
      from = i + c.length;
      const causal = ['따라서', '그러므로', '왜냐하면', '때문에', '결과적으로', '이에 따라'].includes(c);
      out.push({
        start: i,
        end: i + c.length,
        kind: 'connective',
        score: causal ? 0.8 : 0.5,
        reason: causal ? '인과 접속어' : '대조·나열 접속어',
      });
    }
  }
  return out;
}

/* ─────────────────── 4. 문법 형태소 ─────────────────── */

/** 국어·영어 전용. 조사·어미처럼 형태가 의미를 바꾸는 자리. */
const MORPHEME_RE = /(?:은|는|이|가|을|를|에게|께서|으로써|로써|으로서|로서|이라도|라도|더라도|았|었|겠|시|더|네|구나)(?=\s|$|[.,)])/g;

function findMorphemes(text: string): BlankCandidate[] {
  const out: BlankCandidate[] = [];
  MORPHEME_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = MORPHEME_RE.exec(text))) {
    // 앞에 실질 형태소가 붙어 있어야 조사·어미다
    if (m.index === 0 || /\s/.test(text[m.index - 1])) continue;
    const discriminating = ['으로써', '로써', '으로서', '로서', '더라도', '이라도'].includes(m[0]);
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      kind: 'morpheme',
      score: discriminating ? 0.8 : 0.35,
      reason: discriminating ? '의미를 가르는 조사' : '문법 형태소',
    });
  }
  return out;
}

/* ─────────────────── 통합 ─────────────────── */

export interface BlankOptions {
  subject: SubjectKey;
  /** 개념카드 추출 단계에서 확보한 용어 목록. 있으면 정확도가 크게 오른다. */
  termHints?: string[];
  /** 한 문장에서 뽑을 최대 빈칸 수. 2개를 넘기면 문장이 읽히지 않는다. */
  max?: number;
}

/**
 * 우선순위대로 정렬된 빈칸 후보를 돌려준다.
 * 겹치는 구간은 점수가 높은 쪽만 남긴다.
 */
export function findBlankCandidates(text: string, opts: BlankOptions): BlankCandidate[] {
  const boost = SUBJECT_KIND_BOOST[opts.subject] ?? {};

  const all = [
    ...findTerms(text, opts.termHints ?? []),
    ...findNumbers(text),
    ...findConnectives(text),
    // findMorphemes 는 **한국어** 조사·어미를 찾는다. 국어에서만 학습 대상이다.
    // 영어 개념 문장에도 한국어 조사가 잔뜩 들어 있지만 그건 설명을 위한 발판일 뿐이라
    // 점수를 낮추는 걸로는 부족하다 — 후보 자체를 만들지 않는다.
    // (영어 형태소 -s/-ed/-ing 인식은 별건이다. docs/TASKS.md 참고)
    ...(opts.subject === 'korean' ? findMorphemes(text) : []),
  ].map((c) => ({
    ...c,
    score: clamp01(c.score * (KIND_WEIGHT[c.kind] + (boost[c.kind] ?? 0))),
  }));

  all.sort((a, b) => b.score - a.score || a.start - b.start);

  const kept: BlankCandidate[] = [];
  for (const c of all) {
    if (kept.some((k) => c.start < k.end && k.start < c.end)) continue; // 겹침 제거
    kept.push(c);
    if (kept.length >= (opts.max ?? 6)) break;
  }

  // 후보가 하나도 없으면 그 개념카드는 영영 문제가 되지 않는다.
  // 무작위로 지우지는 않되(SPEC 3.1), 문장의 주제어는 지울 만한 자리다.
  if (!kept.length) {
    const topic = findTopicNoun(text);
    if (topic) kept.push(topic);
  }

  return kept.sort((a, b) => b.score - a.score);
}

/**
 * 마지막 수단: 조사가 붙은 주제어/목적어를 빈칸으로 쓴다.
 *
 * "지구계는 …" 의 `지구계`, "…힘을 …" 의 `힘` 같은 자리다.
 * 무작위 마스킹과 다른 점은 위치를 문장 구조로 정한다는 것이다 —
 * 조사 앞의 명사는 그 문장이 무엇에 대한 문장인지를 담고 있다.
 */
function findTopicNoun(text: string): BlankCandidate | null {
  // 을/를/은/는 만 보면 순수 인과 문장이 통째로 빠진다.
  //   "…건물이 튼튼하게 지어진 지역일수록 피해가 대체로 작게 나타난다."
  // 정의문도 아니고 저 조사도 없어서 후보가 0개가 되고, 그러면 개념카드는 생기는데
  // 문항은 영영 안 나온다. 아이는 그 문장을 읽기만 하고 한 번도 테스트받지 않는다.
  // 사회·과학처럼 인과 문장 비중이 높은 과목에서 계속 부딪친다. 주격(이/가)까지 본다.
  const re = /([가-힣]{2,12})(을|를|은|는|이|가)(?=\s)/g;
  let m: RegExpExecArray | null;
  let best: BlankCandidate | null = null;

  while ((m = re.exec(text))) {
    // "경계에서는" 처럼 조사가 이미 붙은 덩어리가 잡힌다. 벗겨내지 않으면
    // 정답이 `경계에서` 가 되어, 아이가 `경계` 라고 쓰면 틀렸다는 말을 듣는다.
    const raw = m[1];
    const word = stripJosa(raw);
    if (STOPWORDS.has(word)) continue;
    if (/^(그것|이것|저것|여기|거기|우리|사람|경우|때문|다음|모두)$/.test(word)) continue;

    // 목적어(을/를) > 주제어(은/는) > 주격(이/가) 순으로 정의 대상일 확률이 높다.
    // 주격을 가장 낮게 두는 이유: "…이 커진다" 처럼 서술의 주어일 때가 많아
    // 지워도 배우는 게 적다. 다른 후보가 있으면 그쪽이 이겨야 한다.
    const josa = m[2];
    const base = josa === '을' || josa === '를' ? 0.34 : josa === '은' || josa === '는' ? 0.3 : 0.26;
    const score = base + Math.min(word.length, 6) * 0.005;
    if (!best || score > best.score) {
      const start = m.index + raw.indexOf(word);
      best = {
        start,
        end: start + word.length,
        kind: 'term',
        score,
        reason: '문장의 주제어 (다른 후보가 없어 선택)',
      };
    }
  }
  return best;
}

/** 문장 하나를 괄호넣기 발문으로 바꾼다. 답은 원문 그대로다. */
export function maskSentence(
  text: string,
  blank: Pick<BlankCandidate, 'start' | 'end'>,
): { stem: string; answer: string } {
  const answer = text.slice(blank.start, blank.end);
  const width = Math.max(4, Math.min(12, answer.length * 2));
  // 줄바꿈 없는 공백( ). 일반 공백을 쓰면 좁은 화면에서 괄호가 줄을 넘어
  // "…물리적 (" / ")가 활발하다" 로 쪼개진다. 폰에서 쓰는 앱이라 이게 기본 상황이다.
  const stem = text.slice(0, blank.start) + '( ' + ' '.repeat(width) + ' )' + text.slice(blank.end);
  return { stem, answer };
}

/**
 * 채점. 아이가 손으로 친 답이라 공백·괄호·조사 차이는 봐준다.
 * 다만 다른 단어를 맞다고 해주지는 않는다.
 */
export function gradeBlank(input: string, answer: string): boolean {
  const norm = (v: string) =>
    v
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/[()[\]{}·,.'"]/g, '');
  const a = norm(input);
  const b = norm(answer);
  if (!a) return false;
  if (a === b) return true;
  // 조사만 다른 경우 허용: "광합성을" vs "광합성"
  return stripJosa(a) === stripJosa(b) && stripJosa(b).length >= 2;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/* ─────────────────── 몇 개를 물을 것인가 ─────────────────── */

/**
 * 2순위 빈칸을 낼 값어치가 있는지 가르는 기준.
 *
 * 이 아래로 내려가면 대개 조사·접속어 조각이라, 문제로 내면 아이 시간만 쓰고
 * 아무것도 안 가르친다.
 */
export const SECOND_BLANK_MIN_SCORE = 0.45;

/**
 * 문장 하나에서 실제로 낼 빈칸을 고른다.
 *
 * - 1순위는 무조건 낸다. 문장마다 물음이 하나는 있어야 개념카드가 죽지 않는다
 *   (인과 문장의 주제어 폴백은 점수가 낮지만 그 문장의 유일한 물음이다).
 * - 2순위는 값어치가 있을 때만. 점수와 무관하게 상위 2개를 무조건 냈더니
 *   1순위가 제대로 된 용어여도 2순위 조사가 그대로 출제됐다.
 *
 * ⚠ **시드와 캡처가 같은 규칙을 써야 한다.** 전에 시드에만 넣었더니 아이가
 *   직접 찍어 올린 유인물에서는 조사 빈칸이 그대로 나왔다 — 정작 더 중요한 쪽이다.
 */
export function worthAsking(blanks: BlankCandidate[]): BlankCandidate[] {
  if (blanks.length === 0) return [];
  const out = [blanks[0]];
  if (blanks[1] && blanks[1].score >= SECOND_BLANK_MIN_SCORE) out.push(blanks[1]);
  return out;
}
