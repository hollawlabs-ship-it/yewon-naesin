/**
 * 빌드된 index.html 에 PWA 메타를 주입한다.
 *
 * 왜 후처리인가: `web.output: "single"` 모드는 `app/+html.tsx` 를 쓰지 않는다
 * (그건 static 렌더링 전용이다). 실제로 +html.tsx 를 두고 빌드했더니 태그가
 * 하나도 안 들어갔다 — 조용히 무시되는 파일이라 더 나빴다.
 * static 으로 바꾸면 라우트마다 프리렌더를 하는데, 이 앱은 시작할 때 SQLite 를
 * 건드려서 서버 렌더에서 깨진다. 그래서 가장 단순하고 확실한 쪽을 택했다.
 *
 * 목적은 하나: **폰 홈 화면에 저장했을 때 앱처럼 열리게 하는 것.**
 * 이게 없으면 iOS 는 페이지 스크린샷을 아이콘으로 쓰고 주소창이 붙은 채 열린다.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'dist/index.html';
if (!existsSync(FILE)) {
  console.error('dist/index.html 이 없다. 먼저 expo export 를 돌릴 것.');
  process.exit(1);
}

// 배포는 /<repo>/ 하위다. 번들 script 태그가 이미 그 경로를 쓰고 있으니 거기서 읽는다 —
// app.json 의 baseUrl 과 두 군데에 적어 두면 언젠가 어긋난다.
const html = readFileSync(FILE, 'utf8');
const m = html.match(/src="([^"]*)\/_expo\/static\//);
const base = m ? m[1] : '';
const url = (f) => `${base}/${f}`;

const TAGS = `
    <link rel="manifest" href="${url('manifest.json')}">
    <link rel="apple-touch-icon" href="${url('apple-touch-icon.png')}">
    <link rel="icon" type="image/png" sizes="192x192" href="${url('icon-192.png')}">
    <meta name="description" content="오늘 배운 걸 오늘 문제로.">
    <!-- iOS 는 manifest 를 거의 안 본다. 홈 화면 실행이 실제로 걸리는 곳은 이 셋이다. -->
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="default">
    <meta name="apple-mobile-web-app-title" content="예원 내신">
    <style>
      /* 홈 화면에서 띄우면 전체 화면이 된다. 스크롤 튕김이 앱 같지 않아 막는다. */
      body { overscroll-behavior-y: none; background-color: #F5F7FA; }
      /* 문항을 길게 눌렀을 때 나오는 회색 하이라이트 제거 */
      * { -webkit-tap-highlight-color: transparent; }
    </style>
`;

let out = html;

// 노치 있는 기기에서 배경이 끝까지 차게 한다.
// user-scalable=no 는 넣지 않는다 — 확대를 막으면 접근성이 죽는다.
out = out.replace(
  /<meta name="viewport"[^>]*>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />',
);

if (out.includes('rel="manifest"')) {
  console.log('PWA 메타 이미 있음 — 건너뜀');
} else {
  out = out.replace('</head>', TAGS + '  </head>');
}

writeFileSync(FILE, out);

// 넣었다고 말만 하지 않는다. 실제로 들어갔는지 확인하고, 아니면 빌드를 실패시킨다.
const check = readFileSync(FILE, 'utf8');
const need = ['rel="manifest"', 'apple-touch-icon', 'apple-mobile-web-app-capable', 'viewport-fit=cover'];
const missing = need.filter((k) => !check.includes(k));
if (missing.length) {
  console.error('주입 실패: ' + missing.join(', '));
  process.exit(1);
}
console.log('PWA 메타 주입 완료 (base="' + base + '")');
