#!/usr/bin/env bash
# Installs the vision-visuals skill for Claude Code (VIS-007).
#
# It copies tools/visuals-skill/vision-visuals/ to ~/.claude/skills/vision-visuals/ and writes the
# copy's own folder into it, in place of {{DIR}} (the skill runs its scripts from there, and its
# permission patterns name them). Run it again after you edit the skill.
#
# It touches only ~/.claude/skills/vision-visuals/. The research skills it starts have their own
# scripts (tools/evidence-skill/install.sh and tools/footage-skill/install.sh).

set -euo pipefail

SKILL_NAME="vision-visuals"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
SOURCE_DIR="${SCRIPT_DIR}/${SKILL_NAME}"
SKILLS_DIR="${HOME}/.claude/skills"
TARGET_DIR="${SKILLS_DIR}/${SKILL_NAME}"
FILES="SKILL.md reference.md api.py apply.py leads.py run_research.sh"

fail() {
  echo "ERROR: $1" >&2
  exit 1
}

# --- Checks ---------------------------------------------------------------------------------

command -v python3 >/dev/null 2>&1 || fail "python3 is not on the PATH."
python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' \
  || fail "python3 is older than 3.9."
for name in ${FILES}; do
  [ -f "${SOURCE_DIR}/${name}" ] || fail "${SOURCE_DIR}/${name} is missing."
done

# The folder is written into permission patterns, so its path may hold only plain characters.
case "${HOME}" in
  *[!A-Za-z0-9/_.-]*)
    fail "Your home folder path '${HOME}' has characters other than letters, digits and / _ . - ."
    ;;
esac

[ ! -L "${SKILLS_DIR}" ] || fail "${SKILLS_DIR} is a link. Not touching it."
[ ! -L "${TARGET_DIR}" ] || fail "${TARGET_DIR} is a link. Remove the link yourself and run this again."
if [ -e "${TARGET_DIR}" ]; then
  [ -d "${TARGET_DIR}" ] || fail "${TARGET_DIR} exists and is not a folder."
  # Only replace a folder that is this skill.
  grep -q "^name: ${SKILL_NAME}\$" "${TARGET_DIR}/SKILL.md" 2>/dev/null \
    || fail "${TARGET_DIR} exists but is not the ${SKILL_NAME} skill. Not replacing it."
fi

# --- Build the copy next to its final place, then swap it in ---------------------------------

mkdir -p "${SKILLS_DIR}"
BUILD_DIR="$(mktemp -d "${SKILLS_DIR}/.${SKILL_NAME}.build.XXXXXX")"
OLD_DIR="${SKILLS_DIR}/.${SKILL_NAME}.old.$$"
trap 'rm -rf "${BUILD_DIR}"' EXIT

for name in ${FILES}; do
  sed "s|{{DIR}}|${TARGET_DIR}|g" "${SOURCE_DIR}/${name}" >"${BUILD_DIR}/${name}"
done
chmod 755 "${BUILD_DIR}/run_research.sh"

if grep -q '{{DIR}}' "${BUILD_DIR}"/*; then
  fail "A {{DIR}} placeholder was left in the copy."
fi
bash -n "${BUILD_DIR}/run_research.sh" || fail "run_research.sh does not parse."
for name in api.py apply.py leads.py; do
  python3 -c 'import ast, sys; ast.parse(open(sys.argv[1]).read())' "${BUILD_DIR}/${name}" \
    || fail "${name} does not parse."
done

if [ -d "${TARGET_DIR}" ]; then
  mv "${TARGET_DIR}" "${OLD_DIR}"
fi
mv "${BUILD_DIR}" "${TARGET_DIR}"
chmod 755 "${TARGET_DIR}"
rm -rf "${OLD_DIR}"

echo
echo "Installed the ${SKILL_NAME} skill in ${TARGET_DIR}"
echo "Use it in Claude Code, opened in the Vision AI STD repository: /${SKILL_NAME} <project id>"
echo

# The research runs in headless Claude Code sessions, with the research skills.
for research in vision-evidence vision-footage; do
  if [ ! -f "${SKILLS_DIR}/${research}/SKILL.md" ]; then
    kind="${research#vision-}"
    echo "NOTE: the ${research} skill is not installed. Run tools/${kind}-skill/install.sh too."
  fi
done
if [ -z "${CLAUDE_BIN:-}" ] && ! command -v claude >/dev/null 2>&1; then
  echo "NOTE: the claude command is not on the PATH, so the research cannot start by itself."
  echo "Install Claude Code for the terminal (https://code.claude.com/docs/en/setup), or set"
  echo "CLAUDE_BIN to the full path of a claude command you already have, for example in ~/.zshenv."
  echo
fi

echo "Restart Claude Code if a session is already open, so that it finds the skill."
