/**
 * 웹 dev 서버 진입점 — **호출자의 PATH 에 기대지 않는다.**
 *
 * 미리보기 런처처럼 PATH 가 비어 있는 환경에서 `npm run web` 을 부르면
 * npm.cmd 는 돌지만 그 안의 `node` 를 못 찾아 그대로 죽는다.
 * 여기서는 지금 돌고 있는 node 실행 파일(process.execPath)의 위치를 PATH 앞에 붙여
 * 하위 프로세스가 확실히 찾게 한다.
 *
 * expo CLI 도 .bin 래퍼(.cmd)를 거치지 않고 js 진입점을 직접 실행한다 —
 * 래퍼는 결국 PATH 의 node 를 다시 찾기 때문이다.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nodeDir = dirname(process.execPath);

const env = {
  ...process.env,
  PATH: nodeDir + (process.platform === 'win32' ? ';' : ':') + (process.env.PATH ?? ''),
};

/** 이 파일을 지금 node 로 직접 실행한다 */
function runNode(script, args = []) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [script, ...args], { cwd: root, env, stdio: 'inherit' });
    p.on('error', reject);
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(script + ' 실패 (exit ' + code + ')'))));
  });
}

const EXPO_CLI = join(root, 'node_modules', 'expo', 'bin', 'cli');
if (!existsSync(EXPO_CLI)) {
  console.error('expo CLI 를 찾지 못했다: ' + EXPO_CLI + '  (npm ci 를 먼저 돌릴 것)');
  process.exit(1);
}

await runNode(join(root, 'scripts', 'copy-sql-wasm.mjs'));
await runNode(join(root, 'scripts', 'make-icons.mjs'));

// expo 는 종료하지 않고 계속 돈다. 여기서 프로세스를 넘겨준다.
const server = spawn(process.execPath, [EXPO_CLI, 'start', '--web'], { cwd: root, env, stdio: 'inherit' });
server.on('exit', (code) => process.exit(code ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.kill(sig));
