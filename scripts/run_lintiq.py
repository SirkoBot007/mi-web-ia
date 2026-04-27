#!/usr/bin/env python3
"""
Code quality runner for lead-gen-stays.

Uses standard linting tools:
  - oxlint for frontend (React/TypeScript)
  - ruff for backend (Python)

Runs both analyzers, counts errors/warnings, and produces a combined
quality score (0-100).

Usage:
  python scripts/run_lintiq.py                        # text to stdout
  python scripts/run_lintiq.py --format json           # JSON to stdout
  python scripts/run_lintiq.py --format json -o report.json
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def detect_frontend_dir(app_dir: Path) -> Path | None:
    """Return the first existing frontend directory candidate, or None."""
    for candidate in ("frontend", "src"):
        d = app_dir / candidate
        if d.is_dir():
            return d
    return None


def run_oxlint(target_dir: Path) -> dict[str, Any] | None:
    """Run oxlint on the frontend directory and return a results dict."""
    npx = "npx"
    cmd = [npx, "oxlint", "--format", "json", str(target_dir)]

    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            cwd=str(target_dir),
            timeout=120,
        )
    except (subprocess.TimeoutExpired, FileNotFoundError) as e:
        print(f"  [ERROR] oxlint failed: {e}", file=sys.stderr)
        return None

    # oxlint exits 1 when there are lint errors, that's expected
    stdout = proc.stdout.strip()
    stderr = proc.stderr.strip()

    # oxlint JSON output is one diagnostic per line (jsonlines)
    diagnostics: list[dict] = []
    if stdout:
        for line in stdout.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                diagnostics.append(json.loads(line))
            except json.JSONDecodeError:
                continue

    # Also try to parse as a single JSON array
    if not diagnostics and stdout:
        try:
            parsed = json.loads(stdout)
            if isinstance(parsed, list):
                diagnostics = parsed
        except json.JSONDecodeError:
            pass

    errors = sum(1 for d in diagnostics if d.get("severity", "").lower() == "error")
    warnings = sum(1 for d in diagnostics if d.get("severity", "").lower() == "warning")

    # If no JSON output, fall back to parsing stderr summary
    if not diagnostics and stderr:
        import re
        m = re.search(r"(\d+)\s+error", stderr)
        if m:
            errors = int(m.group(1))
        m = re.search(r"(\d+)\s+warning", stderr)
        if m:
            warnings = int(m.group(1))

    total_issues = errors + warnings
    # Score: start at 100, deduct 5 per error, 2 per warning, floor at 0
    score = max(0, 100 - (errors * 5) - (warnings * 2))

    return {
        "analyzer": "oxlint",
        "target": str(target_dir),
        "errors": errors,
        "warnings": warnings,
        "total_issues": total_issues,
        "score": score,
        "diagnostics_count": len(diagnostics),
    }


def run_ruff(target_dir: Path) -> dict[str, Any] | None:
    """Run ruff check on the backend directory and return a results dict."""
    cmd = [
        sys.executable, "-m", "ruff", "check",
        "--output-format", "json",
        str(target_dir),
    ]

    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            cwd=str(PROJECT_ROOT),
            timeout=120,
        )
    except (subprocess.TimeoutExpired, FileNotFoundError) as e:
        print(f"  [ERROR] ruff failed: {e}", file=sys.stderr)
        return None

    # ruff exits 1 when there are lint errors
    diagnostics: list[dict] = []
    if proc.stdout.strip():
        try:
            parsed = json.loads(proc.stdout)
            if isinstance(parsed, list):
                diagnostics = parsed
        except json.JSONDecodeError:
            print(f"  [ERROR] ruff produced invalid JSON", file=sys.stderr)
            return None

    errors = 0
    warnings = 0
    for d in diagnostics:
        # ruff doesn't have severity in JSON, but we can categorize by code prefix
        code = d.get("code", "")
        # E/F codes are errors, W codes are warnings, everything else treat as warning
        if code.startswith(("E", "F")):
            errors += 1
        else:
            warnings += 1

    total_issues = errors + warnings
    # Score: start at 100, deduct 5 per error, 2 per warning, floor at 0
    score = max(0, 100 - (errors * 5) - (warnings * 2))

    # Group issues by rule code
    rule_counts: dict[str, int] = {}
    for d in diagnostics:
        code = d.get("code", "unknown")
        rule_counts[code] = rule_counts.get(code, 0) + 1

    return {
        "analyzer": "ruff",
        "target": str(target_dir),
        "errors": errors,
        "warnings": warnings,
        "total_issues": total_issues,
        "score": score,
        "diagnostics_count": len(diagnostics),
        "rule_counts": dict(sorted(rule_counts.items(), key=lambda x: -x[1])),
    }


def build_recommendations(results: list[dict[str, Any]]) -> list[str]:
    """Generate actionable recommendations from analyzer results."""
    recs: list[str] = []
    for r in results:
        name = r["analyzer"]
        if r["errors"] > 0:
            recs.append(f"Fix {r['errors']} {name} error(s) — these indicate real bugs or broken code.")
        if r["warnings"] > 10:
            recs.append(f"Address {r['warnings']} {name} warning(s) to improve maintainability.")
        if r.get("rule_counts"):
            top_rule = next(iter(r["rule_counts"]))
            top_count = r["rule_counts"][top_rule]
            if top_count >= 3:
                recs.append(f"Most frequent {name} issue: {top_rule} ({top_count} occurrences).")
    return recs


def build_combined_result(
    results: list[dict[str, Any]],
    analyzers_run: list[str],
    analyzer_errors: dict[str, str],
) -> dict[str, Any]:
    """Average scores and merge reports."""
    total_score = sum(r["score"] for r in results)
    avg_score = total_score / len(results)
    normalized = avg_score / 100.0

    total_errors = sum(r["errors"] for r in results)
    total_warnings = sum(r["warnings"] for r in results)

    recommendations = build_recommendations(results)

    report: dict[str, Any] = {
        "overall_score": round(avg_score, 2),
        "normalized_score": round(normalized, 4),
        "summary": {
            "total_errors": total_errors,
            "total_warnings": total_warnings,
            "total_issues": total_errors + total_warnings,
        },
        "recommendations": recommendations,
        "analyzers_run": analyzers_run,
        "analyzer_results": {r["analyzer"]: r for r in results},
    }

    if analyzer_errors:
        report["analyzer_errors"] = analyzer_errors

    return report


def format_text(report: dict[str, Any]) -> str:
    """Format the report as human-readable text."""
    lines: list[str] = []
    lines.append(f"Code Quality Score: {report['overall_score']:.1f}/100")
    lines.append(f"Normalized: {report['normalized_score']:.3f}")
    lines.append("")

    s = report["summary"]
    lines.append(f"Total issues: {s['total_issues']} ({s['total_errors']} errors, {s['total_warnings']} warnings)")
    lines.append(f"Analyzers: {', '.join(report['analyzers_run'])}")
    lines.append("")

    for name, result in report.get("analyzer_results", {}).items():
        lines.append(f"--- {name} (score: {result['score']}/100) ---")
        lines.append(f"  Errors: {result['errors']}, Warnings: {result['warnings']}")
        if result.get("rule_counts"):
            lines.append("  Top issues:")
            for rule, count in list(result["rule_counts"].items())[:5]:
                lines.append(f"    {rule}: {count}")
        lines.append("")

    if report.get("recommendations"):
        lines.append("Recommendations:")
        for rec in report["recommendations"]:
            lines.append(f"  - {rec}")

    if report.get("analyzer_errors"):
        lines.append("")
        lines.append("Analyzer errors:")
        for name, err in report["analyzer_errors"].items():
            lines.append(f"  {name}: {err}")

    return "\n".join(lines)


def main() -> int:
    import argparse

    parser = argparse.ArgumentParser(description="Run code quality checks (oxlint + ruff)")
    parser.add_argument(
        "--format", "-f",
        choices=["json", "text"],
        default="json",
        help="Output format (default: json)",
    )
    parser.add_argument("--output", "-o", type=str, help="Write report to file instead of stdout")
    args = parser.parse_args()

    results: list[dict[str, Any]] = []
    analyzers_run: list[str] = []
    analyzer_errors: dict[str, str] = {}

    # --- oxlint (React/TypeScript) ---
    frontend_dir = detect_frontend_dir(PROJECT_ROOT)
    if frontend_dir:
        print(f"Running oxlint on {frontend_dir} ...", file=sys.stderr)
        raw = run_oxlint(frontend_dir)
        if raw:
            results.append(raw)
            analyzers_run.append("oxlint")
        else:
            analyzer_errors["oxlint"] = "analyzer failed or produced no output"
    else:
        print("No frontend directory detected, skipping oxlint.", file=sys.stderr)

    # --- ruff (Python) ---
    backend_dir = PROJECT_ROOT / "backend"
    if not backend_dir.is_dir():
        backend_dir = PROJECT_ROOT
    print(f"Running ruff on {backend_dir} ...", file=sys.stderr)
    raw = run_ruff(backend_dir)
    if raw:
        results.append(raw)
        analyzers_run.append("ruff")
    else:
        analyzer_errors["ruff"] = "analyzer failed or produced no output"

    if not results:
        print("Error: no analyzers produced output", file=sys.stderr)
        return 1

    report = build_combined_result(results, analyzers_run, analyzer_errors)

    if args.format == "text":
        output = format_text(report)
    else:
        output = json.dumps(report, indent=2)

    if args.output:
        Path(args.output).parent.mkdir(parents=True, exist_ok=True)
        Path(args.output).write_text(output, encoding="utf-8")
        print(f"Report written to {args.output}", file=sys.stderr)
    else:
        print(output)

    score = report["overall_score"]
    print(f"\nOverall score: {score:.1f}/100 (normalized: {report['normalized_score']:.3f})", file=sys.stderr)
    print(f"Analyzers run: {', '.join(analyzers_run)}", file=sys.stderr)

    return 1 if score < 50 else 0


if __name__ == "__main__":
    sys.exit(main())
