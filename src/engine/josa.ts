/**
 * 한국어 조사 선택 — 앞말의 받침 유무로 고른다.
 *
 * 엔진이 만드는 문장은 아이가 매일 읽는 문장이다. '0%이에요' · '80%이 되면' 처럼
 * 조사가 어긋나면 읽다가 한 번 걸리고, 그 문장은 처방이 아니라 잡음이 된다.
 *
 * 숫자·기호로 끝나는 문자열은 **글자가 아니라 읽는 소리**가 기준이다.
 *   0 영 · 1 일 · 3 삼 · 6 육 · 7 칠 · 8 팔 → 받침 있음
 *   2 이 · 4 사 · 5 오 · 9 구               → 받침 없음
 *   % 퍼센트 → 받침 없음  ("80%가 되면", "0%예요")
 *
 * 여기에 두는 이유: 이 표는 디자인 토큰도 도메인 라벨도 아니고, 문장을 만드는
 * 엔진 쪽에서만 쓰인다. 화면이 필요해지면 화면에서 import 하면 된다.
 */

/** 받침으로 읽히는 숫자. 0/1/3/6/7/8 (영·일·삼·육·칠·팔) */
const DIGIT_HAS_FINAL: Record<string, boolean> = {
  '0': true,
  '1': true,
  '2': false,
  '3': true,
  '4': false,
  '5': false,
  '6': true,
  '7': true,
  '8': true,
  '9': false,
};

/** 읽는 소리가 정해져 있는 기호. 모르는 기호는 넣지 않는다 */
const SYMBOL_HAS_FINAL: Record<string, boolean> = {
  '%': false, // 퍼센트
};

/**
 * 앞말이 받침으로 끝나는가. 판단할 수 없으면 null.
 * (라틴 문자·모르는 기호는 읽는 소리가 문맥마다 달라 단정하지 않는다)
 */
export function hasFinalConsonant(word: string): boolean | null {
  const w = word.trimEnd();
  if (!w) return null;
  const last = w[w.length - 1];

  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (last >= '0' && last <= '9') return DIGIT_HAS_FINAL[last];
  if (last in SYMBOL_HAS_FINAL) return SYMBOL_HAS_FINAL[last];
  return null;
}

/** 받침이 ㄹ 인가. '으로/로' 는 ㄹ 받침 뒤에서 '로' 가 된다 (서울로) */
function endsWithRieul(word: string): boolean {
  const w = word.trimEnd();
  const last = w[w.length - 1] ?? '';
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 === 8;
  // 1(일) · 7(칠) · 8(팔) 은 ㄹ 로 끝난다
  return last === '1' || last === '7' || last === '8';
}

/** 받침 있을 때 / 없을 때 */
const PAIRS = {
  '이': ['이', '가'],
  '은': ['은', '는'],
  '을': ['을', '를'],
  '과': ['과', '와'],
  '으로': ['으로', '로'],
  '이에요': ['이에요', '예요'],
  '이라': ['이라', '라'],
  // `적은 답은 "5"이었어요` 처럼 아이가 가장 자주 보는 문장에서 걸린다
  '이었': ['이었', '였'],
} as const;

export type JosaKey = keyof typeof PAIRS;

/**
 * 앞말에 조사를 붙여 돌려준다. `josa('80%', '이')` → `'80%가'`
 *
 * 판단할 수 없는 앞말(라틴 문자 등)은 받침 없는 쪽을 쓴다 — 틀려도 문장이 덜 어색하다.
 */
export function josa(word: string, key: JosaKey): string {
  const [withFinal, withoutFinal] = PAIRS[key];
  const has = hasFinalConsonant(word);
  if (key === '으로' && (has === false || endsWithRieul(word))) return word + withoutFinal;
  return word + (has ? withFinal : withoutFinal);
}

/**
 * 조사만 돌려준다. 앞말을 따옴표로 감싸는 등 사이에 뭔가 끼워야 할 때 쓴다.
 *
 * `josa()` 는 앞말까지 붙여 주므로 `'"' + x + '"' + josa(x, '이었')` 처럼 쓰면
 * 앞말이 두 번 나온다 — 실제로 `적은 답은 "5"5였어요` 가 화면에 떴다.
 */
export function josaOnly(word: string, key: JosaKey): string {
  return josa(word, key).slice(word.length);
}
