// Metro 설정.
//
// @anthropic-ai/sdk 는 Node 용 패키지라 자격증명 체인에서 `node:fs` 를 참조한다.
// 그 코드는 API 키를 직접 넘기면 절대 실행되지 않지만(우리는 넘긴다),
// Metro 는 실행 여부와 무관하게 번들 시점에 정적으로 해석하려 들고 거기서 빌드가 깨진다.
//
// 그래서 Node 내장 모듈을 빈 스텁으로 돌린다. 스텁이 실제로 호출되면
// 조용히 undefined 를 돌려주는 대신 명확히 던지게 해서, 잘못된 경로를 탔다는 걸 바로 알 수 있게 한다.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

const NODE_BUILTIN_STUB = path.resolve(__dirname, 'src/shims/node-builtin.js');

const originalResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith('node:')) {
    return { type: 'sourceFile', filePath: NODE_BUILTIN_STUB };
  }
  return originalResolveRequest
    ? originalResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
