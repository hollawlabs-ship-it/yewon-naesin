/**
 * 수학 계산 문항 빌드 — `npm run build:math`
 *
 *   curriculum/math.ts 의 templates
 *     → scripts/verify_variant.py (SymPy 가 직접 풀어서 답·풀이를 만든다)
 *     → src/data/curriculum/math.verified.json   ← 앱이 읽는 것
 *
 * **왜 빌드 시점인가.** SymPy 는 파이썬이라 기기에서 돌지 않는다. 규칙 3은
 * "통과하지 못한 문항은 DB에 들어갈 수 없다" 인데, 기기에서 검증할 수 없으니
 * 검증을 통과한 결과만 앱에 실어 보낸다. 통과 못 한 것은 여기서 걸러진다.
 *
 * 숫자를 사람이 적지 않는 것이 핵심이다. 사람은 범위와 제약만 적고,
 * 값·답·풀이 단계는 SymPy 가 만든다.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync, existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const OUT = 'src/data/curriculum/math.verified.json';

/** math.ts 에서 templates 배열만 꺼낸다 (TS 를 실행하지 않고 읽기 위해) */
function readTemplates() {
  const src = readFileSync('src/data/curriculum/math.ts', 'utf8');
  const m = src.match(/const TEMPLATES:\s*MathTemplate\[\]\s*=\s*(\[[\s\S]*?\n\]);/);
  if (!m) return [];
  // JSON 이 아니라 TS 리터럴이다. 주석과 후행 쉼표를 걷어내고 JSON 으로 읽는다.
  const body = m[1]
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(['"])?([A-Za-z_][A-Za-z0-9_]*)\1?\s*:/g, '"$2":')
    .replace(/'/g, '"')
    .replace(/,(\s*[}\]])/g, '$1');
  try {
    return JSON.parse(body);
  } catch (e) {
    console.error('templates 를 읽지 못했다. math.ts 의 TEMPLATES 리터럴을 확인할 것.');
    console.error(String(e));
    process.exit(1);
  }
}

const templates = readTemplates();
if (templates.length === 0) {
  writeFileSync(OUT, JSON.stringify({ items: [] }, null, 2) + '\n');
  console.log('템플릿이 없다. 빈 결과를 썼다: ' + OUT);
  process.exit(0);
}

// verify_variant.py 가 받는 형태로 바꾼다 (snake_case)
const dir = mkdtempSync(join(tmpdir(), 'mathgen-'));
const inFile = join(dir, 'templates.json');
const outFile = join(dir, 'verified.json');

writeFileSync(
  inFile,
  JSON.stringify(
    templates.map((t) => ({
      id: t.id,
      pattern: t.pattern,
      expression: t.expression,
      solve_for: t.solveFor,
      params: t.params,
      constraints: t.constraints ?? [],
      difficulty: t.difficulty,
      solution_template: t.solutionTemplate,
    })),
  ),
);

const py = process.env.PYTHON || 'python';
const r = spawnSync(
  py,
  ['scripts/verify_variant.py', inFile, '--samples', '3', '--seed', '20260826', '--out', outFile],
  { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' },
);

if (r.status !== 0 || !existsSync(outFile)) {
  console.error('검증 실패. 통과하지 못한 문항은 앱에 실을 수 없다 (규칙 3).');
  if (r.stdout) console.error(r.stdout.slice(0, 2000));
  process.exit(1);
}

// verify_variant.py 의 --out 은 **배열을 그대로** 쓴다 (json.dump(result["items"])).
// stdout 으로는 {ok, templates, verified, items…} 객체를 찍어서 헷갈리기 쉽다.
// 객체로 읽었더니 .items 가 undefined 라 48문항이 통째로 0이 됐는데,
// 종료코드가 0이라 빌드는 "성공"으로 보였다. 그래서 아래에서 개수를 검사한다.
const verified = JSON.parse(readFileSync(outFile, 'utf8'));
const items = Array.isArray(verified) ? verified : (verified.items ?? []);

if (items.length === 0) {
  console.error('템플릿 ' + templates.length + '개를 넣었는데 통과 문항이 0이다.');
  console.error('검증이 정말 전부 실패했는지, 아니면 이 스크립트가 결과를 잘못 읽는지 확인할 것.');
  process.exit(1);
}

// 템플릿 id → 단원. 검증 스크립트는 단원을 모른다.
const unitOf = Object.fromEntries(templates.map((t) => [t.id, t.unitOrder]));

const out = {
  // 사람이 손으로 고치지 말라는 표시. 고쳐도 다음 빌드에 덮인다.
  generatedBy: 'scripts/build-math-items.mjs',
  items: items.map((it) => ({
    templateId: it.template_id,
    unitOrder: unitOf[it.template_id] ?? 0,
    difficulty: it.difficulty,
    stem: it.stem_latex,
    answer: String(it.answer),
    solutionSteps: it.solution_steps ?? [],
    distractors: it.distractors ?? [],
  })),
};

writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
unlinkSync(inFile);
unlinkSync(outFile);

const byLevel = out.items.reduce((a, i) => ({ ...a, [i.difficulty]: (a[i.difficulty] ?? 0) + 1 }), {});
console.log('검증 통과 ' + out.items.length + '문항 → ' + OUT);
console.log('  ' + Object.entries(byLevel).map(([k, v]) => k + '=' + v).join(' · '));
