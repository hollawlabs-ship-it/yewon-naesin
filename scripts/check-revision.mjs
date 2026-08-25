/**
 * 교육과정을 고쳤는데 개정 번호를 안 올렸는지 본다 — `npm run check:revision`
 *
 * 실제로 있었던 일: 수학 기초를 계산 문항으로 바꿔 배포했는데 이미 쓰던 기기에서는
 * 옛 문항이 그대로 나왔다. 코드도 맞고 배포도 초록이라 원인을 찾는 데 한참 걸렸다.
 * 교육과정을 고쳐도 아이에게 닿지 않으면 고친 의미가 없다.
 *
 * 마지막 커밋 이후 `src/data/curriculum/**` 가 바뀌었다면
 * `seed.ts` 의 CURRICULUM_REVISION 도 같이 바뀌어야 한다.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

function changedSince(ref) {
  try {
    return execSync('git diff --name-only ' + ref, { encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    return null; // git 이 없거나 저장소가 아니면 검사를 건너뛴다
  }
}

const changed = changedSince('HEAD');
if (changed === null) {
  console.log('git 을 쓸 수 없어 건너뜀');
  process.exit(0);
}

const curriculumChanged = changed.some(
  (f) => f.startsWith('src/data/curriculum/') && !f.endsWith('math.verified.json'),
);
const seedChanged = changed.includes('src/data/seed.ts');

if (!curriculumChanged) {
  console.log('교육과정 변경 없음 — 건너뜀');
  process.exit(0);
}

const seed = readFileSync('src/data/seed.ts', 'utf8');
const m = seed.match(/CURRICULUM_REVISION = '([^']+)'/);
if (!m) {
  console.error('seed.ts 에서 CURRICULUM_REVISION 을 찾지 못했다.');
  process.exit(1);
}

if (!seedChanged) {
  console.error('교육과정이 바뀌었는데 CURRICULUM_REVISION 을 안 올렸다 (지금 값: ' + m[1] + ').');
  console.error('올리지 않으면 이미 앱을 연 기기에는 옛 내용이 그대로 남는다.');
  console.error('바뀐 파일: ' + changed.filter((f) => f.startsWith('src/data/curriculum/')).join(', '));
  process.exit(1);
}

console.log('교육과정 변경 확인 · CURRICULUM_REVISION = ' + m[1]);
