#!/usr/bin/env bash
set -euo pipefail

# cli-tribunal.sh — Thin, OS-sandboxed read-only bridge to local `codex` / `claude` CLIs.
# Channel B companion to IDE-native `Task(model=...)` in `model-cast`.
#
# Guarantees:
#   1. Deterministic anti-recursion guard (`TRIBUNAL_LEAF_SESSION=1`).
#   2. Strict CLI/OS read-only sandboxing (NEVER copies repo trees, NEVER trusts prompt-only read-only).
#   3. Bounded wall-clock timeout (default 300s) so hung external CLIs never block indefinitely.

if [[ "${TRIBUNAL_LEAF_SESSION:-0}" == "1" ]]; then
  echo "[cli-tribunal] Refusing recursive invocation inside an active TRIBUNAL_LEAF_SESSION." >&2
  exit 2
fi

ENGINE="auto"
CWD="$(pwd)"
MODEL=""
OUT_FILE=""
TIMEOUT_SEC=300

while [[ $# -gt 0 ]]; do
  case "$1" in
    --engine)
      ENGINE="${2:-auto}"
      shift 2
      ;;
    --cwd)
      CWD="${2:-$(pwd)}"
      shift 2
      ;;
    --model)
      MODEL="${2:-}"
      shift 2
      ;;
    --out)
      OUT_FILE="${2:-}"
      shift 2
      ;;
    --timeout)
      TIMEOUT_SEC="${2:-300}"
      shift 2
      ;;
    -h|--help)
      cat <<'USAGE'
Usage: cli-tribunal.sh [--engine auto|codex|claude] [--cwd DIR] [--model MODEL] [--out FILE] [--timeout SEC] < prompt.md
Reads the Challenger prompt from stdin and runs a strictly read-only external CLI session.
USAGE
      exit 0
      ;;
    *)
      echo "[cli-tribunal] Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

if [[ ! -d "${CWD}" ]]; then
  echo "[cli-tribunal] Target directory does not exist: ${CWD}" >&2
  exit 1
fi

PROMPT_BODY="$(cat)"
if [[ -z "${PROMPT_BODY// }" ]]; then
  echo "[cli-tribunal] Empty prompt on stdin." >&2
  exit 1
fi

if [[ "${ENGINE}" == "auto" ]]; then
  if command -v codex >/dev/null 2>&1; then
    ENGINE="codex"
  elif command -v claude >/dev/null 2>&1; then
    ENGINE="claude"
  else
    echo "[cli-tribunal] Neither 'codex' nor 'claude' CLI is installed on PATH. Use Channel A (native Task subagent) instead." >&2
    exit 127
  fi
fi

LEAF_HEADER="[TRIBUNAL_LEAF_SESSION=1] Strict read-only leaf audit. Do NOT edit files, do NOT run destructive commands, and do NOT invoke delegation skills or subagents."
FULL_PROMPT="${LEAF_HEADER}"$'\n\n'"${PROMPT_BODY}"

TMP_OUT="$(mktemp "${TMPDIR:-/tmp}/cli-tribunal.XXXXXX")"
trap 'rm -f "${TMP_OUT}"' EXIT

export TRIBUNAL_LEAF_SESSION=1

run_with_timeout() {
  python3 - "${TIMEOUT_SEC}" "$@" <<'PY'
import subprocess, sys
timeout_s = int(sys.argv[1])
cmd = sys.argv[2:]
try:
    res = subprocess.run(cmd, stdin=sys.stdin, timeout=timeout_s)
    sys.exit(res.returncode)
except subprocess.TimeoutExpired:
    sys.stderr.write(f"[cli-tribunal] Timed out after {timeout_s}s: {' '.join(cmd[:3])}\n")
    sys.exit(124)
PY
}

case "${ENGINE}" in
  codex)
    command -v codex >/dev/null 2>&1 || { echo "[cli-tribunal] 'codex' CLI not found." >&2; exit 127; }
    CMD=(codex exec -s read-only --ephemeral -C "${CWD}" -o "${TMP_OUT}")
    [[ -n "${MODEL}" ]] && CMD+=(-m "${MODEL}")
    CMD+=(-)
    printf '%s\n' "${FULL_PROMPT}" | run_with_timeout "${CMD[@]}" >/dev/null
    ;;
  claude)
    command -v claude >/dev/null 2>&1 || { echo "[cli-tribunal] 'claude' CLI not found." >&2; exit 127; }
    CMD=(claude -p --permission-mode plan --no-session-persistence --disallowedTools "Edit,Write,NotebookEdit" --effort high)
    [[ -n "${MODEL}" ]] && CMD+=(--model "${MODEL}")
    (cd "${CWD}" && printf '%s\n' "${FULL_PROMPT}" | run_with_timeout "${CMD[@]}" > "${TMP_OUT}")
    ;;
  *)
    echo "[cli-tribunal] Unsupported --engine '${ENGINE}' (expected auto, codex, or claude)." >&2
    exit 1
    ;;
esac

if [[ -n "${OUT_FILE}" ]]; then
  mkdir -p "$(dirname "${OUT_FILE}")"
  cp "${TMP_OUT}" "${OUT_FILE}"
fi

cat "${TMP_OUT}"
