"""SARAS Programming Test 01 — controlled demonstration only.

Checks syntax/signature, runs six functional tests on *only* the two known,
SHA-256 verified demonstration solutions, scores deterministically, and
optionally requests evidence-grounded feedback from local Ollama.

NOT a sandbox for arbitrary student programs. Never use this executor for
untrusted submissions; production SARAS needs a separately secured runner.
"""

from __future__ import annotations

import argparse
import ast
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import urllib.error
import urllib.request

TRUSTED_SHA256 = {
    # These hashes correspond to the exact two example files in this package.
    "a15a54f89ff1cd5f88a9d0678131722ed1d03d4d65fe633018fb22422d415c15": "correct demonstration",
    "e195d8112bcb06d05cf7a1f901e2dca6b46422c082ab956c38751f74c649c664": "buggy demonstration",
}

CASES = [
    {"name": "positive even integers", "values": [2, 4, 6, 8], "expected": 4},
    {"name": "no even integers", "values": [1, 3, 5], "expected": 0},
    {"name": "empty list", "values": [], "expected": 0},
    {"name": "zero and mixed negatives", "values": [0, 1, -2, -3], "expected": 2},
    {"name": "negative even integers", "values": [-4, -6, 7, 9], "expected": 2},
    {"name": "repeated even integers", "values": [2, 2, 3, 4], "expected": 3},
]

# This process executes only the SHA-256 allowlisted, supplied sample files.
# Encoded source is passed as an argument after SHA verification so the child
# never reads a user-controlled replacement file from disk.
CHILD_HARNESS = r'''
import base64
import contextlib
import io
import json
import sys

cases = json.loads(sys.argv[2])
namespace = {"__name__": "__saras_verified_sample__"}
rows = []
try:
    source = base64.b64decode(sys.argv[1]).decode("utf-8")
    with contextlib.redirect_stdout(io.StringIO()):
        exec(compile(source, "verified_sample.py", "exec"), namespace)
    fn = namespace.get("count_even")
    for case in cases:
        row = dict(case)
        try:
            if not callable(fn):
                raise ValueError("Required function count_even is unavailable")
            with contextlib.redirect_stdout(io.StringIO()):
                result = fn(list(case["values"]))
            row["actual"] = result if result is None or isinstance(result, (str, int, float, bool, list, dict)) else repr(result)
            row["passed"] = (type(result) is int and result == case["expected"])
        except Exception as exc:
            row["actual"] = None
            row["passed"] = False
            row["error"] = f"{type(exc).__name__}: {str(exc)[:200]}"
        rows.append(row)
    print(json.dumps({"tests": rows}, ensure_ascii=False))
except Exception as exc:
    print(json.dumps({"error": f"{type(exc).__name__}: {str(exc)[:300]}"}))
    sys.exit(2)
'''


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="SARAS verified-sample Python program assessment")
    parser.add_argument("--file", type=Path, required=True, help="Path to supplied demonstration .py file")
    parser.add_argument("--expected", type=int, choices=range(21), metavar="0..20", help="Reference score")
    parser.add_argument("--no-ai", action="store_true", help="Skip Ollama feedback")
    parser.add_argument("--model", default="qwen3.5:4b", help="Ollama model for feedback")
    parser.add_argument("--ollama-url", default="http://127.0.0.1:11434/api/generate")
    parser.add_argument("--timeout", type=int, default=120, help="Ollama request timeout (seconds)")
    return parser.parse_args()


def static_checks(source: str) -> tuple[bool, bool, str | None]:
    try:
        tree = ast.parse(source)
    except SyntaxError as exc:
        return False, False, f"{exc.msg} (line {exc.lineno})"
    has_signature = any(
        isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
        and node.name == "count_even"
        and len(node.args.posonlyargs) == 0
        and len(node.args.args) == 1
        and node.args.args[0].arg == "numbers"
        and not node.args.vararg
        and not node.args.kwarg
        and not node.args.kwonlyargs
        for node in tree.body
    )
    return True, has_signature, None


def run_known_sample(source_bytes: bytes) -> list[dict]:
    encoded = base64.b64encode(source_bytes).decode("ascii")
    completed = subprocess.run(
        [sys.executable, "-I", "-B", "-c", CHILD_HARNESS, encoded, json.dumps(CASES)],
        text=True,
        capture_output=True,
        timeout=10,
        check=False,
    )
    if completed.returncode != 0:
        raise RuntimeError("Verified demo runner failed: " + completed.stdout[:400] + completed.stderr[:200])
    data = json.loads(completed.stdout)
    rows = data.get("tests")
    if not isinstance(rows, list) or len(rows) != len(CASES):
        raise ValueError("Runner did not return all six test cases")
    for expected_case, row in zip(CASES, rows):
        if row.get("name") != expected_case["name"] or row.get("expected") != expected_case["expected"]:
            raise ValueError("Runner returned unexpected test case data")
    return rows


def request_feedback(report: dict, model: str, url: str, timeout: int) -> dict:
    evidence = {
        "task": "count_even(numbers): count all even integers, including 0 and negative even integers",
        "verified_score": report["score"],
        "maximum_score": 20,
        "syntax_valid": report["syntax_valid"],
        "function_signature_valid": report["function_signature_valid"],
        "functional_test_results": report["tests"],
    }
    prompt = (
        "You are the SARAS AI feedback assistant. The score and test outputs have already "
        "been checked by a deterministic evaluator. NEVER change or recalculate the score. "
        "Refer only to the supplied evidence. Explain test failures accurately, recommend "
        "specific improvements, and avoid assuming unseen qualities of the code. "
        "Return exactly two JSON string fields: justification and feedback.\n\n"
        + json.dumps(evidence, ensure_ascii=False)
    )
    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False,
        "think": False,
        "format": "json",
        "options": {"temperature": 0, "num_ctx": 4096},
    }
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        outer = json.load(resp)
    ai = json.loads(outer["response"])
    if set(ai) != {"justification", "feedback"} or not all(isinstance(ai[k], str) and ai[k].strip() for k in ai):
        raise ValueError("Model response must contain only non-empty justification and feedback strings")
    return {"justification": ai["justification"], "feedback": ai["feedback"], "ollama_seconds": round(outer.get("total_duration", 0) / 1e9, 2)}


def main() -> int:
    args = parse_args()
    path = args.file.expanduser().resolve()
    if path.suffix.lower() != ".py" or not path.is_file():
        print(f"ERROR: Python file not found: {path}", file=sys.stderr)
        return 2
    raw = path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    kind = TRUSTED_SHA256.get(digest)
    if kind is None:
        print("ERROR: This demo only executes the two verified sample .py files included in the ZIP.", file=sys.stderr)
        print("Arbitrary or edited student programs require an isolated execution sandbox (future SARAS work).", file=sys.stderr)
        return 2
    try:
        source = raw.decode("utf-8")
    except UnicodeDecodeError:
        print("ERROR: Sample file encoding must be UTF-8", file=sys.stderr)
        return 2
    syntax_valid, signature_valid, syntax_error = static_checks(source)
    try:
        tests = run_known_sample(raw) if syntax_valid else [{**item, "actual": None, "passed": False} for item in CASES]
    except (subprocess.TimeoutExpired, RuntimeError, ValueError, json.JSONDecodeError) as exc:
        print(f"ERROR: Controlled test runner failed: {exc}", file=sys.stderr)
        return 2
    score = (4 if syntax_valid else 0) + (4 if signature_valid else 0) + 2 * sum(bool(item["passed"]) for item in tests)
    report = {
        "assessment": "SARAS Programming Test 01 — Count Even Numbers",
        "file": path.name,
        "verified_demo": kind,
        "sha256": digest,
        "score": score,
        "max_score": 20,
        "syntax_valid": syntax_valid,
        "syntax_error": syntax_error,
        "function_signature_valid": signature_valid,
        "tests": tests,
        "ai": None,
        "requires_faculty_validation": True,
        "note": "Controlled demonstration only; not a production sandbox or SARAS application integration.",
    }
    print("\n=== SARAS PROGRAMMING TEST 01 ===")
    print(f"File: {path.name} ({kind})")
    print(f"Syntax valid: {'YES (4/4)' if syntax_valid else 'NO (0/4)'}")
    print(f"Function signature: {'MET (4/4)' if signature_valid else 'NOT MET (0/4)'}")
    for item in tests:
        status = "PASS" if item["passed"] else "FAIL"
        print(f"  {item['name']:<28} {status:<5} expected={item['expected']}  actual={item.get('actual')} ")
    print(f"Deterministic score: {score}/20")
    if args.expected is not None:
        print(f"Reference score check: {'PASS' if score == args.expected else 'FAIL'} (expected {args.expected})")
    if not args.no_ai:
        try:
            ai = request_feedback(report, args.model, args.ollama_url, args.timeout)
            report["ai"] = ai
            print("\n=== OLLAMA AI FEEDBACK ===")
            print("Justification:", ai["justification"])
            print("Feedback:", ai["feedback"])
            print(f"Ollama total request: {ai['ollama_seconds']} seconds")
        except (urllib.error.URLError, TimeoutError, OSError, ValueError, KeyError, json.JSONDecodeError) as exc:
            report["ai_error"] = str(exc)
            print(f"AI feedback unavailable: {exc}")
    report_file = path.with_suffix(".evaluation.json")
    report_file.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nReport saved: {report_file}")
    print("Prototype only: no changes were made to the SARAS application.")
    return 0 if args.expected is None or score == args.expected else 1


if __name__ == "__main__":
    sys.exit(main())
