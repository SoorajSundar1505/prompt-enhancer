#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CURSOR_DIR="${HOME}/.cursor"
HOOKS_DIR="${CURSOR_DIR}/hooks"
HOOK_SCRIPT="${HOOKS_DIR}/cursor-enhance-hook.mjs"
HOOKS_JSON="${CURSOR_DIR}/hooks.json"

mkdir -p "${HOOKS_DIR}"
cp "${ROOT_DIR}/scripts/cursor-enhance-hook.mjs" "${HOOK_SCRIPT}"
chmod +x "${HOOK_SCRIPT}"

HOOK_ENTRY='{
  "command": "node ./hooks/cursor-enhance-hook.mjs",
  "timeout": 120
}'

if [ ! -f "${HOOKS_JSON}" ]; then
  cat > "${HOOKS_JSON}" <<EOF
{
  "version": 1,
  "hooks": {
    "beforeSubmitPrompt": [
      ${HOOK_ENTRY}
    ]
  }
}
EOF
  echo "Created ${HOOKS_JSON}"
else
  node <<'NODE' "${HOOKS_JSON}" "${HOOK_ENTRY}"
const fs = require('fs');
const hooksPath = process.argv[2];
const hookEntry = JSON.parse(process.argv[3]);

const config = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
config.version = config.version ?? 1;
config.hooks = config.hooks ?? {};

const existing = config.hooks.beforeSubmitPrompt ?? [];
const alreadyInstalled = existing.some(
  (hook) => hook.command?.includes('cursor-enhance-hook.mjs')
);

if (!alreadyInstalled) {
  config.hooks.beforeSubmitPrompt = [...existing, hookEntry];
}

fs.writeFileSync(hooksPath, `${JSON.stringify(config, null, 2)}\n`);
console.log(`Updated ${hooksPath}`);
NODE
fi

echo ""
echo "Cursor hook installed globally at ${HOOK_SCRIPT}"
echo "1. Start API: npm run dev"
echo "2. Restart Cursor"
echo "3. Open Cursor Settings → Hooks to verify beforeSubmitPrompt is active"
