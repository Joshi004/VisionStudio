#!/usr/bin/env bash
# Runs the research of one Vision AI STD round in a headless Claude Code session (VIS-007).
#
#   run_research.sh evidence|footage <round folder> [prompt]
#
# The session starts in the round folder, never in the repository (it holds secrets research does
# not need). It loads no MCP server, has only the built-in tools research uses (no Write or Edit:
# only the capture tool writes files), and may use only what the research skill allows (the
# `allowed-tools` line of the installed skill) plus Skill and Agent. Anything else is refused,
# not asked (permission mode dontAsk). The owner's own user settings still apply, as when a round
# is opened in Claude Code by hand.
#
# The prompt is the round's own (the fenced prompt in brief/README.md) unless one is given, such
# as a redo of a few items. The session log (stream-json) is appended to <round folder>.log, next
# to the round. Set CLAUDE_BIN when the claude command is not on the PATH.

set -euo pipefail

fail() {
  echo "ERROR: $1" >&2
  exit 1
}

[ $# -ge 2 ] && [ $# -le 3 ] || fail "usage: run_research.sh evidence|footage <round folder> [prompt]"
KIND="$1"
ROUND="${2%/}"
PROMPT="${3:-}"

case "${KIND}" in
  evidence) SKILL="vision-evidence"; BRIEF="brief/claims.json" ;;
  footage) SKILL="vision-footage"; BRIEF="brief/footage.json" ;;
  *) fail "The first argument is evidence or footage, not '${KIND}'." ;;
esac

SKILL_MD="${HOME}/.claude/skills/${SKILL}/SKILL.md"
[ -f "${SKILL_MD}" ] || fail "The ${SKILL} skill is not installed: run tools/${KIND}-skill/install.sh in the repository."
[ -d "${ROUND}" ] || fail "${ROUND} is not a folder."
[ -f "${ROUND}/${BRIEF}" ] || fail "${ROUND} has no ${BRIEF}, so it is not a round of ${KIND} research."
[ ! -e "${ROUND}/.git" ] || fail "${ROUND} is a repository. Research runs only in a round folder."

CLAUDE="${CLAUDE_BIN:-$(command -v claude || true)}"
[ -n "${CLAUDE}" ] && [ -x "${CLAUDE}" ] || fail "The claude command is not on the PATH. Install Claude Code for the terminal (https://code.claude.com/docs/en/setup), or set CLAUDE_BIN to its full path."
command -v python3 >/dev/null 2>&1 || fail "python3 is not on the PATH."

# The skill's allowed tools, one per entry (commas inside a Bash(...) pattern are kept).
ALLOWED=()
while IFS= read -r -d '' tool; do
  ALLOWED+=("${tool}")
done < <(python3 - "${SKILL_MD}" <<'PY'
import sys

line = next(
    (row for row in open(sys.argv[1], encoding="utf-8") if row.startswith("allowed-tools:")), ""
)
value = line.partition(":")[2].strip()
tools, depth, current = [], 0, ""
for char in value:
    depth += char == "("
    depth -= char == ")"
    if char == "," and depth == 0:
        tools.append(current.strip())
        current = ""
    else:
        current += char
tools.append(current.strip())
sys.stdout.write("".join(tool + "\0" for tool in tools if tool))
PY
)
[ "${#ALLOWED[@]}" -gt 0 ] || fail "${SKILL_MD} has no allowed-tools line."
case "${ALLOWED[*]}" in
  *"{{TOOL}}"*) fail "The installed ${SKILL} skill still has a {{TOOL}} placeholder: run tools/${KIND}-skill/install.sh again." ;;
esac

if [ -z "${PROMPT}" ]; then
  PROMPT="$(python3 - "${ROUND}/brief/README.md" <<'PY'
import sys

text = open(sys.argv[1], encoding="utf-8").read()
parts = text.split(chr(96) * 3)  # the fence, written so that bash 3.2 can parse this script
print(parts[1].strip() if len(parts) > 2 else "")
PY
)"
  [ -n "${PROMPT}" ] || fail "${ROUND}/brief/README.md has no prompt."
fi

LOG="${ROUND}.log"
{
  echo "=== $(date '+%Y-%m-%d %H:%M:%S') ${KIND} research in ${ROUND}"
  echo "=== prompt: ${PROMPT}"
} >>"${LOG}"

cd "${ROUND}"
set +e
printf '%s' "${PROMPT}" | "${CLAUDE}" -p \
  --permission-mode dontAsk \
  --strict-mcp-config \
  --tools "Bash,Read,Glob,Grep,WebSearch,WebFetch,Skill,Agent" \
  --output-format stream-json \
  --verbose \
  --allowedTools "${ALLOWED[@]}" Skill Agent \
  >>"${LOG}" 2>&1
STATUS=$?
set -e

echo "=== exit ${STATUS}" >>"${LOG}"
python3 - "${LOG}" <<'PY'
import json
import sys

result = None
for row in open(sys.argv[1], encoding="utf-8", errors="replace"):
    if '"type":"result"' in row.replace(" ", ""):
        try:
            result = json.loads(row)
        except ValueError:
            pass
if result is None:
    print("No result in the log: the session did not finish. Read the log.")
else:
    print(f"Session {result.get('subtype')}, {result.get('num_turns')} turns.")
    print(str(result.get("result") or "")[-1500:])
PY
echo "Exit ${STATUS}. Log: ${LOG}"
exit "${STATUS}"
