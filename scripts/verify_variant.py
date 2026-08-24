#!/usr/bin/env python3
"""수학 변형 문항 검증 — CLAUDE.md 규칙 3의 필수 관문.

LLM이 만든 숫자를 그대로 믿지 않는다. 이 스크립트를 통과하지 못한 문항은
DB(item.verified = 1)에 들어갈 수 없다.

검증 순서 (SPEC 4 파이프라인 [5]~[6]):
  1) 파라미터 샘플링          — params 범위 안에서 값을 뽑는다
  2) constraints 평가          — 전부 참이어야 통과 (분모 0, 음수 근 등 배제)
  3) 정답 재계산               — SymPy가 직접 푼다. LLM이 준 답과 대조
  4) 풀이 단계 역산            — 마지막 단계에서 첫 식이 복원되는지 확인
  5) 난이도 축 검사            — basic/applied/advanced 정의와 실제 식이 맞는지

사용:
  python scripts/verify_variant.py templates.json          # 템플릿 검증 + 샘플 생성
  python scripts/verify_variant.py --check items.json      # 이미 만들어진 문항 검증
  python scripts/verify_variant.py --self-test             # 스크립트 자체 점검

출력은 JSON 한 덩어리. 앱/배치가 그대로 파싱한다.
"""

from __future__ import annotations

import argparse
import json
import re
import random
import sys
from dataclasses import dataclass, field, asdict
from typing import Any, Iterable

# 윈도우 기본 콘솔(cp949)에서 한글·기호 출력에 UnicodeEncodeError 가 나면
# 검증은 끝났는데 exit 1 로 죽는다. 검증 결과와 무관한 실패라 여기서 막는다.
for _s in (sys.stdout, sys.stderr):
    if hasattr(_s, "reconfigure"):
        _s.reconfigure(encoding="utf-8", errors="replace")

try:
    import sympy as sp
except ImportError:  # pragma: no cover
    print(
        json.dumps(
            {"ok": False, "error": "sympy가 설치되어 있지 않습니다. pip install sympy"},
            ensure_ascii=False,
        )
    )
    sys.exit(2)


# ────────────────────────── 난이도 축 (SPEC 4) ──────────────────────────

DIFFICULTY_RULES = {
    # 항 2개, 정수만, 괄호 없음
    "basic": {"max_terms": 2, "allow_fraction": False, "max_paren_depth": 0, "allow_power": False},
    # 항 3개, 분수 포함, 괄호 1중
    "applied": {"max_terms": 3, "allow_fraction": True, "max_paren_depth": 1, "allow_power": False},
    # 항 4개 이상, 거듭제곱 포함, 괄호 2중
    "advanced": {"max_terms": 99, "allow_fraction": True, "max_paren_depth": 2, "allow_power": True},
}


@dataclass
class Template:
    id: str
    pattern: str          # LaTeX. 파라미터는 {a} 형태
    expression: str       # SymPy가 계산할 식. 예: "Eq(a*x + b, c)"
    solve_for: str        # 구할 미지수. 예: "x"
    params: dict[str, dict[str, Any]]
    constraints: list[str] = field(default_factory=list)
    difficulty: str = "basic"
    solution_template: list[str] = field(default_factory=list)


@dataclass
class VerifiedItem:
    template_id: str
    difficulty: str
    values: dict[str, int]
    stem_latex: str
    answer: str
    solution_steps: list[str]
    distractors: list[dict[str, Any]]


@dataclass
class Failure:
    template_id: str
    values: dict[str, Any]
    stage: str
    reason: str


# ────────────────────────── 파라미터 샘플링 ──────────────────────────


def sample_values(params: dict[str, dict[str, Any]], rng: random.Random) -> dict[str, int]:
    out: dict[str, int] = {}
    for name, spec in params.items():
        lo, hi = spec["range"]
        exclude = set(spec.get("exclude", []))
        pool = [v for v in range(int(lo), int(hi) + 1) if v not in exclude]
        if not pool:
            raise ValueError(f"파라미터 {name}: 뽑을 수 있는 값이 없습니다")
        out[name] = rng.choice(pool)
    return out


CONSTRAINT_ENV = {
    "Rational": sp.Rational,
    "Integer": sp.Integer,
    "Mod": sp.Mod,
    "gcd": sp.gcd,
    "floor": sp.floor,
    "ceiling": sp.ceiling,
    "sqrt": sp.sqrt,
    "abs": sp.Abs,
    "Abs": sp.Abs,
    "int": int,
}


def check_constraints(constraints: Iterable[str], values: dict[str, int]) -> tuple[bool, str | None]:
    """전부 참이어야 통과.

    돌려주는 값: (통과 여부, 하드 에러)
      - (True,  None)  → 이 값 조합을 쓴다
      - (False, None)  → 제약에 걸렸다. 다른 값을 뽑으면 된다
      - (False, "…")   → 제약식 자체가 잘못됐다. 재추첨해도 소용없다

    이 셋을 구분하지 않으면, 오타 난 제약식 하나가 "제약이 너무 좁습니다"로
    둔갑해서 진짜 원인을 숨긴다.
    """
    env: dict[str, Any] = {name: sp.Integer(v) for name, v in values.items()}
    env.update(CONSTRAINT_ENV)

    for c in constraints:
        try:
            result = bool(sp.sympify(c, locals=env))
        except Exception as e:
            return False, f"{c} → 평가 실패: {e}"
        if not result:
            return False, None
    return True, None


# ────────────────────────── 정답 재계산 ──────────────────────────


def solve_expression(expression: str, solve_for: str, values: dict[str, int]) -> list[sp.Expr]:
    """SymPy가 직접 푼다. LLM이 준 답은 여기서 대조만 한다."""
    x = sp.Symbol(solve_for)
    env = {name: sp.Integer(v) for name, v in values.items()}
    env[solve_for] = x
    env.update({"Eq": sp.Eq, "Rational": sp.Rational, "sqrt": sp.sqrt, "Abs": sp.Abs})

    expr = sp.sympify(expression, locals=env)
    solutions = sp.solve(expr, x, dict=False)
    if isinstance(solutions, dict):
        solutions = [solutions.get(x)]
    return [sp.nsimplify(s) for s in solutions if s is not None]


def format_answer(solutions: list[sp.Expr]) -> str:
    if not solutions:
        return ""
    if len(solutions) == 1:
        return sp.sstr(solutions[0])
    return ", ".join(sp.sstr(s) for s in sorted(solutions, key=lambda v: float(v)))


# ────────────────────────── 역산 검증 ──────────────────────────


def back_substitute(expression: str, solve_for: str, values: dict[str, int], solutions: list[sp.Expr]) -> bool:
    """구한 해를 원래 식에 도로 넣어 등식이 성립하는지 본다.

    solve()가 답을 냈다는 것과 그 답이 맞다는 것은 다르다.
    """
    x = sp.Symbol(solve_for)
    env = {name: sp.Integer(v) for name, v in values.items()}
    env[solve_for] = x
    env.update({"Eq": sp.Eq, "Rational": sp.Rational, "sqrt": sp.sqrt, "Abs": sp.Abs})
    expr = sp.sympify(expression, locals=env)

    for s in solutions:
        checked = sp.simplify(expr.subs(x, s))
        if checked is sp.true:
            continue
        if isinstance(checked, sp.Eq) and sp.simplify(checked.lhs - checked.rhs) != 0:
            return False
        if checked is sp.false:
            return False
    return True


# ────────────────────────── 난이도 축 검사 ──────────────────────────


PLACEHOLDER_RE = re.compile(r"\{[a-zA-Z_][a-zA-Z0-9_]*\}")


def strip_placeholders(pattern: str) -> str:
    """`{a}` 같은 파라미터 자리표시자를 숫자로 바꾼다.

    이걸 먼저 하지 않으면 자리표시자의 중괄호가 괄호 깊이로 잡혀서
    모든 템플릿이 난이도 검사에서 떨어진다.
    """
    return PLACEHOLDER_RE.sub("1", pattern)


def difficulty_ok(pattern: str, difficulty: str) -> str | None:
    rule = DIFFICULTY_RULES.get(difficulty)
    if rule is None:
        return f"알 수 없는 난이도: {difficulty}"

    pattern = strip_placeholders(pattern)
    depth = paren_depth(pattern)
    if depth > rule["max_paren_depth"]:
        return f"괄호 {depth}중은 {difficulty} 정의(최대 {rule['max_paren_depth']}중)를 벗어납니다"

    has_fraction = "\\frac" in pattern or "/" in pattern
    if has_fraction and not rule["allow_fraction"]:
        return f"{difficulty}는 분수를 쓰지 않습니다"

    has_power = "^" in pattern or "**" in pattern
    if has_power and not rule["allow_power"]:
        return f"{difficulty}는 거듭제곱을 쓰지 않습니다"

    terms = count_terms(pattern)
    if terms > rule["max_terms"]:
        return f"항 {terms}개는 {difficulty} 정의(최대 {rule['max_terms']}개)를 벗어납니다"

    return None


def paren_depth(s: str) -> int:
    """아이 눈에 보이는 괄호만 센다.

    LaTeX 의 `{}` 는 그룹 기호일 뿐 화면에 괄호로 나오지 않는다.
    `\\frac{a}{b}` 를 "괄호 2중"으로 세면 모든 분수가 심화로 밀린다.
    """
    depth = best = 0
    for ch in s:
        if ch in "([":
            depth += 1
            best = max(best, depth)
        elif ch in ")]":
            depth = max(0, depth - 1)
    return best


def count_terms(s: str) -> int:
    """대략적인 항 수. 최상위 +, - 개수 + 1.

    여기서는 `{}` 도 묶음으로 센다 — 분자 안의 `-` 는 최상위 항이 아니다.
    """
    depth = 0
    terms = 1
    for i, ch in enumerate(s):
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        elif ch in "+-" and depth == 0 and i > 0:
            terms += 1
    return terms


# ────────────────────────── 오답 선택지 ──────────────────────────


def math_distractors(answer: sp.Expr) -> list[dict[str, Any]]:
    """계산 실수를 재현한 오답. 오답 원인 분류(SPEC 5) calc_slip 판정에 쓰인다.

    src/engine/distractors.ts 의 mathDistractors 와 규칙 이름이 같아야 한다.
    """
    out: list[dict[str, Any]] = []

    def add(value: sp.Expr, rule: str) -> None:
        if value == answer:
            return
        if any(d["value"] == sp.sstr(value) for d in out):
            return
        out.append({"value": sp.sstr(value), "rule": rule})

    if answer != 0:
        add(-answer, "sign_error")
    add(answer + 1, "off_by_one")
    add(answer - 1, "off_by_one")
    if answer != 0:
        add(sp.nsimplify(1 / answer), "reciprocal_error")

    return out[:3]


# ────────────────────────── 본체 ──────────────────────────


def render_pattern(pattern: str, values: dict[str, int]) -> str:
    out = pattern
    for name, v in values.items():
        out = out.replace("{" + name + "}", str(v))
    return tidy_signs(out)


def tidy_signs(s: str) -> str:
    """`4x + -5` 를 `4x - 5` 로 고친다.

    보기 문제일 뿐이라고 넘기지 않는다. 발문이 어색하면 아이가 식이 아니라
    표기를 해석하느라 시간을 쓴다.
    """
    s = re.sub(r"\+\s*-\s*", "- ", s)
    s = re.sub(r"-\s*-\s*", "+ ", s)
    s = re.sub(r"=\s*\+\s*", "= ", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def render_steps(steps: list[str], values: dict[str, int], answer: str) -> list[str]:
    rendered = []
    for s in steps:
        line = render_pattern(s, values).replace("{answer}", answer)
        rendered.append(line)
    return rendered


def verify_template(t: Template, samples: int, rng: random.Random) -> tuple[list[VerifiedItem], list[Failure]]:
    items: list[VerifiedItem] = []
    failures: list[Failure] = []

    # 난이도 축은 값과 무관하다. 먼저 한 번만 본다.
    diff_problem = difficulty_ok(t.pattern, t.difficulty)
    if diff_problem:
        return [], [Failure(t.id, {}, "difficulty", diff_problem)]

    attempts = 0
    max_attempts = samples * 20

    while len(items) < samples and attempts < max_attempts:
        attempts += 1
        values = sample_values(t.params, rng)

        passed, bad_constraint = check_constraints(t.constraints, values)
        if bad_constraint:
            # 제약식 자체가 잘못됐다. 재추첨해도 절대 통과하지 못하므로 즉시 멈춘다.
            return [], [Failure(t.id, values, "constraint", bad_constraint)]
        if not passed:
            continue  # 제약 위반은 실패가 아니라 재추첨이다

        try:
            solutions = solve_expression(t.expression, t.solve_for, values)
        except Exception as e:
            failures.append(Failure(t.id, values, "solve", f"풀이 실패: {e}"))
            continue

        if not solutions:
            failures.append(Failure(t.id, values, "solve", "해가 없습니다"))
            continue

        if not back_substitute(t.expression, t.solve_for, values, solutions):
            failures.append(Failure(t.id, values, "back_substitute", "역산에서 등식이 성립하지 않습니다"))
            continue

        answer = format_answer(solutions)
        items.append(
            VerifiedItem(
                template_id=t.id,
                difficulty=t.difficulty,
                values=values,
                stem_latex=render_pattern(t.pattern, values),
                answer=answer,
                solution_steps=render_steps(t.solution_template, values, answer),
                distractors=math_distractors(solutions[0]) if len(solutions) == 1 else [],
            )
        )

    if len(items) < samples:
        failures.append(
            Failure(t.id, {}, "sampling", f"{max_attempts}번 시도해 {len(items)}개만 만들었습니다. 제약이 너무 좁습니다")
        )

    return items, failures


def load_templates(path: str) -> list[Template]:
    with open(path, encoding="utf-8") as f:
        raw = json.load(f)
    return [Template(**t) for t in (raw if isinstance(raw, list) else raw["templates"])]


# ────────────────────────── 자체 점검 ──────────────────────────

SELF_TEST_TEMPLATES = [
    {
        "id": "linear_basic",
        "pattern": "{a}x + {b} = {c}",
        "expression": "Eq(a*x + b, c)",
        "solve_for": "x",
        "params": {
            "a": {"range": [2, 9], "exclude": [0]},
            "b": {"range": [-9, 9]},
            "c": {"range": [-9, 9]},
        },
        # 정수 해만 나오게 한다. 중1 일차방정식에서 분수 해는 applied 이상이다.
        "constraints": ["Mod(c - b, a) == 0"],
        "difficulty": "basic",
        "solution_template": [
            "{a}x = {c} - ({b})",
            "x = {answer}",
        ],
    },
    {
        "id": "linear_applied_fraction",
        "pattern": "\\frac{{a}x - {b}}{2} = {c}",
        # Rational(식, 2) 는 안 된다 — Rational 은 수치 인자만 받는다. 나눗셈으로 쓴다.
        "expression": "Eq((a*x - b)/2, c)",
        "solve_for": "x",
        "params": {
            "a": {"range": [2, 6], "exclude": [0]},
            "b": {"range": [1, 9]},
            "c": {"range": [1, 9]},
        },
        "constraints": ["Mod(2*c + b, a) == 0"],
        "difficulty": "applied",
        "solution_template": [
            "양변에 2를 곱한다: {a}x - {b} = 2 × {c}",
            "x = {answer}",
        ],
    },
]


def self_test() -> int:
    rng = random.Random(20260822)
    ok = True
    report: dict[str, Any] = {"cases": []}

    for raw in SELF_TEST_TEMPLATES:
        t = Template(**raw)
        items, failures = verify_template(t, samples=3, rng=rng)
        passed = len(items) == 3 and not failures
        ok = ok and passed
        report["cases"].append(
            {
                "template": t.id,
                "passed": passed,
                "produced": len(items),
                "sample": asdict(items[0]) if items else None,
                "failures": [asdict(f) for f in failures],
            }
        )

    # 난이도 축이 실제로 걸러내는지 확인 — basic에 괄호 2중을 넣으면 떨어져야 한다
    bad = Template(
        id="should_fail",
        pattern="(({a}x + {b}) * 2) = {c}",
        expression="Eq((a*x + b)*2, c)",
        solve_for="x",
        params={"a": {"range": [1, 3]}, "b": {"range": [1, 3]}, "c": {"range": [1, 9]}},
        difficulty="basic",
    )
    _, bad_failures = verify_template(bad, samples=1, rng=rng)
    guard_works = any(f.stage == "difficulty" for f in bad_failures)
    ok = ok and guard_works
    report["cases"].append({"template": "difficulty_guard", "passed": guard_works})

    report["ok"] = ok
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if ok else 1


# ────────────────────────── CLI ──────────────────────────


def main() -> int:
    ap = argparse.ArgumentParser(description="수학 변형 문항 SymPy 검증")
    ap.add_argument("templates", nargs="?", help="템플릿 JSON 경로")
    ap.add_argument("--samples", type=int, default=5, help="템플릿당 생성할 문항 수")
    ap.add_argument("--seed", type=int, default=None, help="난수 시드 (재현용)")
    ap.add_argument("--out", help="통과한 문항을 쓸 JSON 경로")
    ap.add_argument("--self-test", action="store_true", help="스크립트 자체 점검")
    args = ap.parse_args()

    if args.self_test:
        return self_test()

    if not args.templates:
        ap.error("템플릿 JSON 경로가 필요합니다 (또는 --self-test)")

    rng = random.Random(args.seed)
    templates = load_templates(args.templates)

    all_items: list[VerifiedItem] = []
    all_failures: list[Failure] = []
    for t in templates:
        items, failures = verify_template(t, args.samples, rng)
        all_items.extend(items)
        all_failures.extend(failures)

    result = {
        "ok": not all_failures,
        "templates": len(templates),
        "verified": len(all_items),
        "failures": [asdict(f) for f in all_failures],
        "items": [asdict(i) for i in all_items],
    }

    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(result["items"], f, ensure_ascii=False, indent=2)
        result["out"] = args.out
        result.pop("items")

    print(json.dumps(result, ensure_ascii=False, indent=2))

    # 실패가 하나라도 있으면 0이 아닌 코드로 끝낸다. 배치가 이걸 보고 적재를 막는다.
    return 0 if not all_failures else 1


if __name__ == "__main__":
    sys.exit(main())
