/**
 * PWA 아이콘 생성 — 의존성 없이 PNG 를 직접 인코딩한다.
 *
 * 홈 화면에 저장했을 때 아이콘이 없으면 iOS 는 페이지 스크린샷을 쓴다.
 * 매일 여는 아이콘이 흐릿한 캡처면 안 여는 앱이 된다.
 *
 * 그림: 파란 바탕 + 흰 카드 + 카드 안의 빈칸(괄호 넣기). 이 앱이 하는 일 그대로다.
 * 글자는 넣지 않는다 — 폰트 없이 그리면 어느 크기에서든 뭉갠다.
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const ACCENT = [0x2f, 0x6f, 0xed];
const WHITE = [0xff, 0xff, 0xff];
const SOFT = [0xea, 0xf1, 0xfe];

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** RGB 픽셀 배열을 PNG 로 */
function png(width, height, pixels) {
  const raw = Buffer.alloc(height * (width * 3 + 1));
  let o = 0;
  for (let y = 0; y < height; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const p = pixels[y * width + x];
      raw[o++] = p[0];
      raw[o++] = p[1];
      raw[o++] = p[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: truecolor
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** 모서리 둥근 사각형 안인가 */
function inRounded(x, y, left, top, w, h, r) {
  if (x < left || y < top || x >= left + w || y >= top + h) return false;
  const cx = Math.min(Math.max(x, left + r), left + w - r);
  const cy = Math.min(Math.max(y, top + r), top + h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function draw(size) {
  const px = new Array(size * size);
  const u = size / 100; // 100 기준 좌표계

  // 카드
  const cardL = 18 * u, cardT = 26 * u, cardW = 64 * u, cardH = 48 * u, cardR = 8 * u;
  // 글줄 두 개 — 위는 이어진 줄, 아래는 가운데가 비어 있다 (괄호 넣기)
  const lineH = 6 * u;
  const l1T = 40 * u, l1L = 27 * u, l1W = 46 * u;
  const l2T = 54 * u, l2L = 27 * u;
  const gapL = 44 * u, gapW = 16 * u; // 빈칸

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let c = ACCENT;
      if (inRounded(x, y, cardL, cardT, cardW, cardH, cardR)) {
        c = WHITE;
        if (y >= l1T && y < l1T + lineH && x >= l1L && x < l1L + l1W) c = SOFT;
        if (y >= l2T && y < l2T + lineH && x >= l2L && x < l2L + l1W) {
          c = x >= gapL && x < gapL + gapW ? WHITE : SOFT;
        }
        // 빈칸 테두리
        if (y >= l2T - u && y < l2T + lineH + u && x >= gapL - u && x < gapL + gapW + u) {
          const inner = y >= l2T && y < l2T + lineH && x >= gapL && x < gapL + gapW;
          if (!inner) c = ACCENT;
        }
      }
      px[y * size + x] = c;
    }
  }
  return png(size, size, px);
}

mkdirSync('public', { recursive: true });
for (const size of [192, 512, 180]) {
  const name = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`;
  writeFileSync(`public/${name}`, draw(size));
  console.log('public/' + name);
}
