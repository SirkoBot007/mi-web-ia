#!/usr/bin/env bash
#
# quality_report.sh — Run lintiq + e2e tests and save timestamped reports.
#
# Reports are written to: test_reports/<YYYY-MM-DD_HH-MM-SS>/
#   ├── lintiq_report.json
#   ├── e2e_results.json
#   └── summary.txt
#
# Usage:
#   bash scripts/quality_report.sh
#   bash scripts/quality_report.sh --skip-e2e   # lintiq only
#   bash scripts/quality_report.sh --skip-lint   # e2e only

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TIMESTAMP="$(date +%Y-%m-%d_%H-%M-%S)"
REPORT_DIR="${PROJECT_ROOT}/test_reports/${TIMESTAMP}"

mkdir -p "${REPORT_DIR}"

SKIP_E2E=false
SKIP_LINT=false

for arg in "$@"; do
  case "$arg" in
    --skip-e2e) SKIP_E2E=true ;;
    --skip-lint) SKIP_LINT=true ;;
  esac
done

LINTIQ_EXIT=0
E2E_EXIT=0
LINTIQ_SCORE="skipped"
E2E_PASS="skipped"
E2E_FAIL="skipped"

# PIDs of servers we start (for cleanup)
BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "  Cleaning up..."
  [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null && echo "  Stopped backend (pid $BACKEND_PID)"
  [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null && echo "  Stopped frontend (pid $FRONTEND_PID)"
  wait 2>/dev/null
}
trap cleanup EXIT

# ── Start servers for e2e ───────────────────────────────────────────────────
if [ "$SKIP_E2E" = false ]; then
  echo "═══════════════════════════════════════════════════"
  echo "  Starting backend & frontend servers..."
  echo "═══════════════════════════════════════════════════"

  # Backend: uvicorn on port 8001
  if ! lsof -i :8001 -sTCP:LISTEN >/dev/null 2>&1; then
    echo "  Starting backend on :8001 ..."
    (cd "${PROJECT_ROOT}" && RATELIMIT_ENABLED=false uvicorn backend.server:app --host 0.0.0.0 --port 8001 --no-access-log \
      > "${REPORT_DIR}/backend.log" 2>&1) &
    BACKEND_PID=$!

    # Wait for backend to be ready (up to 30s)
    echo -n "  Waiting for backend"
    for i in $(seq 1 30); do
      if curl -sf http://localhost:8001/docs >/dev/null 2>&1 || curl -sf http://localhost:8001/api >/dev/null 2>&1; then
        echo " ready!"
        break
      fi
      echo -n "."
      sleep 1
      if [ "$i" -eq 30 ]; then
        echo " timeout! (check ${REPORT_DIR}/backend.log)"
      fi
    done
  else
    echo "  Backend already running on :8001"
  fi

  # Frontend: vite on port 3005 (matches playwright config)
  if ! lsof -i :3005 -sTCP:LISTEN >/dev/null 2>&1; then
    echo "  Starting frontend on :3005 ..."
    (cd "${PROJECT_ROOT}/frontend" && npx vite --port 3005 \
      > "${REPORT_DIR}/frontend.log" 2>&1) &
    FRONTEND_PID=$!

    # Wait for frontend to be ready (up to 30s)
    echo -n "  Waiting for frontend"
    for i in $(seq 1 30); do
      if curl -sf http://localhost:3005 >/dev/null 2>&1; then
        echo " ready!"
        break
      fi
      echo -n "."
      sleep 1
      if [ "$i" -eq 30 ]; then
        echo " timeout! (check ${REPORT_DIR}/frontend.log)"
      fi
    done
  else
    echo "  Frontend already running on :3005"
  fi

  # Seed admin user for e2e tests (idempotent — promotes if exists, creates if not)
  echo "  Seeding admin user..."
  python3 -m backend.scripts.seed_admin \
    --email admin@test.com --password AdminPass123 --name "Admin User" 2>&1 \
    || python3 -m backend.scripts.seed_admin --email admin@test.com --promote 2>&1 \
    || echo "  (admin seed/promote warning — may already exist)"

  echo ""
fi

# ── Lintiq ──────────────────────────────────────────────────────────────────
if [ "$SKIP_LINT" = false ]; then
  echo "═══════════════════════════════════════════════════"
  echo "  Running lintiq analysis..."
  echo "═══════════════════════════════════════════════════"

  if python3 "${PROJECT_ROOT}/scripts/run_lintiq.py" \
       --format json \
       -o "${REPORT_DIR}/lintiq_report.json"; then
    LINTIQ_EXIT=0
  else
    LINTIQ_EXIT=$?
  fi

  # Extract score from JSON report
  if [ -f "${REPORT_DIR}/lintiq_report.json" ]; then
    LINTIQ_SCORE=$(python3 -c "
import json, sys
try:
    r = json.load(open('${REPORT_DIR}/lintiq_report.json'))
    print(f\"{r['overall_score']:.1f}/100\")
except Exception as e:
    print(f'parse error: {e}', file=sys.stderr)
    print('N/A')
")
  fi

  echo ""
  echo "  Lintiq score: ${LINTIQ_SCORE}"
  echo ""
fi

# ── E2E Tests ───────────────────────────────────────────────────────────────
if [ "$SKIP_E2E" = false ]; then
  echo "═══════════════════════════════════════════════════"
  echo "  Running e2e tests (Playwright)..."
  echo "═══════════════════════════════════════════════════"

  E2E_DIR="${PROJECT_ROOT}/tests"

  if [ ! -d "${E2E_DIR}/node_modules" ]; then
    echo "  Installing e2e dependencies..."
    (cd "${E2E_DIR}" && npm install --silent 2>/dev/null)
  fi

  # Use reuseExistingServer since we already started servers above
  if (cd "${E2E_DIR}" && npx playwright test \
       --reporter=json \
       2>/dev/null) > "${REPORT_DIR}/e2e_results.json" 2>&1; then
    E2E_EXIT=0
  else
    E2E_EXIT=$?
  fi

  # Extract pass/fail counts from Playwright JSON report
  if [ -f "${REPORT_DIR}/e2e_results.json" ]; then
    read -r E2E_PASS E2E_FAIL <<< "$(python3 -c "
import json, sys
try:
    r = json.load(open('${REPORT_DIR}/e2e_results.json'))
    stack = list(r.get('suites', []))
    p = f = 0
    while stack:
        suite = stack.pop()
        for spec in suite.get('specs', []):
            for test in spec.get('tests', []):
                for result in test.get('results', []):
                    if result.get('status') == 'passed':
                        p += 1
                    else:
                        f += 1
        stack.extend(suite.get('suites', []))
    print(p, f)
except Exception as e:
    print(f'parse error: {e}', file=sys.stderr)
    print('0 0')
" 2>/dev/null || echo "0 0")"
  fi

  echo ""
  echo "  E2E results: ${E2E_PASS} passed, ${E2E_FAIL} failed"
  echo ""
fi

# ── Summary ─────────────────────────────────────────────────────────────────
SUMMARY="${REPORT_DIR}/summary.txt"
cat > "${SUMMARY}" <<EOF
Quality Report — ${TIMESTAMP}
══════════════════════════════════════════════════

Lintiq
  Score:  ${LINTIQ_SCORE}
  Exit:   ${LINTIQ_EXIT}
  Report: ${REPORT_DIR}/lintiq_report.json

E2E Tests (Playwright)
  Passed: ${E2E_PASS}
  Failed: ${E2E_FAIL}
  Exit:   ${E2E_EXIT}
  Report: ${REPORT_DIR}/e2e_results.json

══════════════════════════════════════════════════
EOF

echo "═══════════════════════════════════════════════════"
echo "  QUALITY REPORT SUMMARY"
echo "═══════════════════════════════════════════════════"
cat "${SUMMARY}"
echo ""
echo "  Reports saved to: ${REPORT_DIR}/"
echo "═══════════════════════════════════════════════════"

# Exit non-zero if either step failed
if [ "$LINTIQ_EXIT" -ne 0 ] || [ "$E2E_EXIT" -ne 0 ]; then
  exit 1
fi
