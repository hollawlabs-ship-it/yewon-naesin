/**
 * 텍스트 후처리. OCR 결과를 개념카드로 만들기 전에 거치는 단계.
 * 순수 함수만 둔다.
 */
import { hasFinalConsonant } from '../engine/josa';
// 정의문에서 피정의어만 남기는 규칙은 한 곳에 둔다 — 두 군데면 언젠가 갈린다
import { definedTerm } from '../engine/blanks';

/**
 * 문장 분리. 한국어 교과서 문체 기준 — "~이다.", "~한다." 로 끝난다.
 *
 * 후방탐색(lookbehind)을 쓰지 않는다. Hermes 엔진이 지원하지 않아 런타임에서 터진다.
 */
export function splitSentences(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((line) => splitOnSentenceEnd(line))
    .map((s) => s.trim())
    .filter((s) => s.length >= 6)
    .filter((s) => !/^[0-9]+[.)]\s*$/.test(s)) // 번호만 있는 줄 제거
    .map(stripBullet);
}

/** 종결 부호 뒤 공백에서 끊는다. 부호는 앞 문장에 남긴다. */
function splitOnSentenceEnd(line: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < line.length; i += 1) {
    if (!'.!?。'.includes(line[i])) continue;
    // 소수점·번호("1.5", "3. ")는 문장 끝이 아니다
    if (/\d/.test(line[i - 1] ?? '') && /\d/.test(line[i + 1] ?? '')) continue;
    if (!/\s/.test(line[i + 1] ?? ' ')) continue;
    out.push(line.slice(start, i + 1));
    start = i + 1;
  }
  if (start < line.length) out.push(line.slice(start));
  return out;
}

const stripBullet = (s: string) => s.replace(/^\s*(?:[-•·▶◦*]|\d+[.)]|\([0-9가-힣]\))\s*/, '');

/**
 * 용어 후보 추출. 빈칸 선정(SPEC 3.1)과 오답 생성(SPEC 3.2)이 이 목록을 쓴다.
 * 완벽하지 않아도 된다 — 검수 큐에서 사람이 고칠 수 있다.
 */
/**
 * `이라고` 의 조사 쪽 `이` 를 뗀다.
 *
 * 최소 일치(`{2,20}?`)가 두 글자를 요구해서 **한 글자 용어**에서는 `이` 까지 딸려 온다:
 *   `…식을 항이라고 한다.` → `항이`
 * 여기서 뽑힌 용어는 빈칸 선정의 힌트로 들어가고 힌트는 정의문보다 점수가 높아서,
 * blanks.ts 만 고치면 이쪽이 이겨서 정답이 그대로 `항이` 가 된다.
 *
 * 받침이 있으면 `이라고`, 없으면 `라고` 다. 그래서 앞 글자에 받침이 있을 때만 뗀다.
 */
function stripDefinitionYi(word: string): string {
  if (!word.endsWith('이')) return word;
  const stem = word.slice(0, -1);
  if (!stem) return word;
  return hasFinalConsonant(stem) === true ? stem : word;
}

export function extractTerms(sentence: string): string[] {
  const out = new Set<string>();
  /** 정의문이 직접 지목한 용어. 한 글자여도 살린다 */
  const defined = new Set<string>();

  // "X를 Y라고 한다/하며/부른다" 의 Y.
  // `라고 한다`만 잡으면 안 된다 — 교과서는 "…라고 하며, …" 로 문장을 잇는 경우가 아주 많고,
  // 그 문장들이 통째로 빈칸 후보 0개가 되어 개념카드가 영영 문제로 안 나갔다.
  // 최소 일치(`{2,20}?`)여야 "화성암이라고"에서 "화성암이"가 아니라 "화성암"이 잡힌다.
  // 공백을 허용해야 두 어절 용어가 산다. 전에는 `[가-힣]` 만 봐서
  // `명사적 용법` → `용법`, `등속 직선 운동` → `운동` 으로 잘렸다.
  // 잘린 조각이 힌트로 들어가면 점수 1.0 이라 정작 제대로 된 용어를 눌러 버리고,
  // 그 조각이 단원의 다른 문장에도 걸려 엉뚱한 곳이 빈칸이 된다.
  for (const re of [
    /([가-힣A-Za-z0-9·\s]{2,20}?)(?:이)?라고\s*(?:한다|하며|하고|부른다|부르며|합니다)/g,
    // `~라 한다` 는 앞에 공백을 허용하면 `…라고 한` 의 `한` 까지 걸려 쓰레기가 나온다.
    // 이 패턴만 공백 없이 둔다.
    /([가-힣A-Za-z0-9·]{2,20}?)(?:이)?라\s*(?:한다|하며|부른다)/g,
  ]) {
    re.lastIndex = 0;
    let d: RegExpExecArray | null;
    while ((d = re.exec(sentence))) {
      const term = stripDefinitionYi(definedTerm(d[1].trim()));
      if (!term) continue;
      out.add(term);
      defined.add(term);
    }
  }

  // "X란 ..." 의 X. \b 는 한글에서 경계로 잡히지 않으므로 전방탐색을 쓴다.
  const topic = sentence.match(/^([가-힣A-Za-z0-9·]{2,20}?)(?:이)?란(?=\s|$)/);
  if (topic) out.add(topic[1].trim());

  // 원어 병기: 광합성(photosynthesis)
  const paren = /([가-힣]{2,10})\s*\(\s*[A-Za-z][A-Za-z\s]{2,}\)/g;
  let m: RegExpExecArray | null;
  while ((m = paren.exec(sentence))) out.add(m[1]);

  // 용어 어미
  const SUFFIX = /([가-힣]{1,6}(?:현상|작용|반응|법칙|원리|에너지|운동|구조|기관|조직|세포|분자|원자|이온|농도|밀도|압력|전류|전압|저항|중력|부력|증발|응결|풍화|퇴적))/g;
  while ((m = SUFFIX.exec(sentence))) out.add(m[1]);

  // 한 글자는 대개 쓰레기 조각이라 버린다. 다만 정의문이 **대놓고 지목한** 용어는
  // 한 글자여도 진짜다 (`…식을 항이라고 한다` 의 `항`). 그것만 남긴다.
  return [...out].filter((t) => (defined.has(t) ? t.length >= 1 : t.length >= 2) && t.length <= 20);
}

/**
 * 형광펜·별표가 걸린 문장에 가중치를 준다.
 * emphasisScore 는 SPEC 7.2 출제확률 공식의 세 번째 항이다.
 * 이 값이 비어 있으면 예상문제는 랜덤 출제와 다를 게 없다.
 */
export function emphasisScoreOf(opts: { emphasized: boolean; hasStar?: boolean; hasExamNote?: boolean }): number {
  let s = 0;
  if (opts.emphasized) s += 0.5;
  if (opts.hasStar) s += 0.3;
  if (opts.hasExamNote) s += 0.4;
  return Math.min(1, s);
}

/** "시험 나온다" 류의 메모 검출 */
export const EXAM_NOTE_RE = /시험\s*(에)?\s*(나온|출제|중요)|중요|별표|★|꼭\s*외|암기/;
