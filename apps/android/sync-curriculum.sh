#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_JSON="${SCRIPT_DIR}/../../packages/curriculum/dist/curriculum.json"
TARGET_DIR="${SCRIPT_DIR}/app/src/main/assets"
TARGET_JSON="${TARGET_DIR}/curriculum.json"

if [[ ! -s "${SOURCE_JSON}" ]]; then
  echo "ERROR: Curriculum bundle not found or empty at: ${SOURCE_JSON}" >&2
  echo "Run 'npm run build' in packages/curriculum/ first." >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js is required to validate ${SOURCE_JSON}." >&2
  exit 1
fi

node -e '
  const fs = require("node:fs");
  const raw = fs.readFileSync(process.argv[1], "utf8");
  const data = JSON.parse(raw);
  if (!data || typeof data !== "object" || !Array.isArray(data.modules) || data.modules.length === 0) {
    console.error("ERROR: Curriculum JSON is invalid or missing modules.");
    process.exit(1);
  }
' "${SOURCE_JSON}"

mkdir -p "${TARGET_DIR}"
TMP_JSON="${TARGET_JSON}.tmp.$$"
trap 'rm -f "${TMP_JSON}"' EXIT
cp "${SOURCE_JSON}" "${TMP_JSON}"
mv -f "${TMP_JSON}" "${TARGET_JSON}"
trap - EXIT

BYTES=$(wc -c < "${TARGET_JSON}")
echo "Synced curriculum.json (${BYTES} bytes) -> ${TARGET_JSON}"
