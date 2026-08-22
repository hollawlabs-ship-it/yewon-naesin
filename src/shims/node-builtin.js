/**
 * Node 내장 모듈(`node:fs` 등) 자리를 메우는 스텁. metro.config.js 가 여기로 돌린다.
 *
 * React Native 에는 파일시스템 모듈이 없다. 여기 있는 함수가 실제로 불렸다는 것은
 * Node 전용 코드 경로를 탔다는 뜻이므로, 조용히 넘어가지 않고 바로 던진다.
 * (@anthropic-ai/sdk 의 자격증명 체인은 API 키를 직접 넘기면 호출되지 않는다.)
 */
function unavailable() {
  throw new Error(
    'Node 전용 모듈을 앱에서 호출했습니다. ' +
      'Anthropic 클라이언트에 apiKey 를 직접 넘기고 있는지 확인하세요 (src/ocr/claudeVision.ts).',
  );
}

module.exports = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === '__esModule') return true;
      if (prop === 'default') return module.exports;
      return unavailable;
    },
  },
);
