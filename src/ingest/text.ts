/**
 * 텍스트 후처리. OCR 결과를 개념카드로 만들기 전에 거치는 단계.
 * 순수 함수만 둔다.
 */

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
export function extractTerms(sentence: string): string[] {
  const out = new Set<string>();

  // "X를 Y라고 한다/하며/부른다" 의 Y.
  // `라고 한다`만 잡으면 안 된다 — 교과서는 "…라고 하며, …" 로 문장을 잇는 경우가 아주 많고,
  // 그 문장들이 통째로 빈칸 후보 0개가 되어 개념카드가 영영 문제로 안 나갔다.
  // 최소 일치(`{2,20}?`)여야 "화성암이라고"에서 "화성암이"가 아니라 "화성암"이 잡힌다.
  for (const re of [
    /([가-힣A-Za-z0-9·]{2,20}?)(?:이)?라고\s*(?:한다|하며|하고|부른다|부르며|합니다)/g,
    /([가-힣A-Za-z0-9·]{2,20}?)(?:이)?라\s*(?:한다|하며|부른다)/g,
  ]) {
    re.lastIndex = 0;
    let d: RegExpExecArray | null;
    while ((d = re.exec(sentence))) out.add(d[1].trim());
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

  return [...out].filter((t) => t.length >= 2 && t.length <= 20);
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
