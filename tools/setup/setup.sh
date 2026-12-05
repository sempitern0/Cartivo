#!/usr/bin/env bash
# Cartivo — primer arranque en Linux, macOS, WSL o Git Bash.
#
#   ./tools/setup/setup.sh            # Node, pnpm y dependencias
#   ./tools/setup/setup.sh --e2e      # además, Chromium para las pruebas E2E
#   ./tools/setup/setup.sh --check    # además, check, lint y pruebas unitarias
#   ./tools/setup/setup.sh --yes      # sin preguntar antes de instalar fnm
#
# Las versiones salen del repositorio (.node-version y "packageManager" de
# package.json). Solo instala lo que falta, sin sudo, y se puede repetir.
set -euo pipefail

E2E=0 CHECK=0 YES=0
for arg in "$@"; do
  case "$arg" in
    --e2e) E2E=1 ;;
    --check) CHECK=1 ;;
    --yes | -y) YES=1 ;;
    -h | --help) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Opción desconocida: $arg (usa --help)" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

step() { printf '\n\033[1;36m▸ %s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
fail() { printf '  \033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }

NODE_VERSION="$(tr -d '[:space:]v' < .node-version)"
PNPM_VERSION="$(sed -n 's/.*"packageManager": *"pnpm@\([^"]*\)".*/\1/p' package.json)"
[ -n "$NODE_VERSION" ] || fail "No se pudo leer .node-version"
[ -n "$PNPM_VERSION" ] || fail "No se pudo leer packageManager en package.json"
echo "Cartivo pide Node $NODE_VERSION y pnpm $PNPM_VERSION."

step "Git"
have git || fail "Instala Git (https://git-scm.com) y vuelve a ejecutar este script."
ok "$(git --version)"

step "Node $NODE_VERSION"
if have node && [ "$(node -v)" = "v$NODE_VERSION" ]; then
  ok "Node $(node -v) ya instalado"
else
  if ! have fnm; then
    if have brew; then
      brew install fnm
    elif have winget.exe; then
      winget.exe install --id Schniz.fnm -e --accept-source-agreements --accept-package-agreements
    else
      # Instalador oficial de fnm (https://github.com/Schniz/fnm), en el
      # directorio del usuario y sin tocar el perfil de la shell.
      if [ "$YES" -ne 1 ]; then
        # Sin terminal (CI, tubería) read no lee nada: cuenta como «no».
        answer=""
        read -r -p "  Falta fnm (gestor de versiones de Node). ¿Instalarlo con su instalador oficial? [s/N] " answer || true
        case "$answer" in [sSyY]*) ;; *) fail "Instala Node $NODE_VERSION (o fnm) y vuelve a ejecutar." ;; esac
      fi
      have curl || fail "Hace falta curl para instalar fnm."
      installer="$(mktemp)"
      trap 'rm -f "$installer"' EXIT
      curl -fsSL https://fnm.vercel.app/install -o "$installer" ||
        fail "No se pudo descargar el instalador de fnm. Instala Node $NODE_VERSION o fnm a mano y vuelve a ejecutar."
      bash "$installer" --skip-shell
      export PATH="$HOME/.local/share/fnm:$HOME/.fnm:$PATH"
    fi
  fi
  have fnm || fail "fnm no está en el PATH: abre una terminal nueva y vuelve a ejecutar."
  eval "$(fnm env --use-on-cd --shell bash)"
  fnm install "$NODE_VERSION"
  fnm use "$NODE_VERSION"
  [ "$(node -v)" = "v$NODE_VERSION" ] || fail "Node activo: $(node -v), se esperaba v$NODE_VERSION"
  ok "Node $(node -v) (fnm)"
  echo "  Para tenerlo en cada terminal, añade a tu ~/.bashrc o ~/.zshrc:"
  echo "    eval \"\$(fnm env --use-on-cd)\""
fi

step "pnpm $PNPM_VERSION"
if have pnpm && [ "$(pnpm -v)" = "$PNPM_VERSION" ]; then
  ok "pnpm $(pnpm -v) ya activo"
else
  if have corepack && corepack enable 2>/dev/null && corepack prepare "pnpm@$PNPM_VERSION" --activate; then
    ok "pnpm activado con corepack"
  else
    npm install -g "pnpm@$PNPM_VERSION"
  fi
  [ "$(pnpm -v)" = "$PNPM_VERSION" ] || fail "pnpm activo: $(pnpm -v), se esperaba $PNPM_VERSION"
  ok "pnpm $(pnpm -v)"
fi

step "Dependencias"
pnpm install --frozen-lockfile
pnpm verify:core
ok "Dependencias instaladas y núcleos WASM verificados"

if [ "$E2E" -eq 1 ]; then
  step "Chromium para las pruebas E2E"
  pnpm exec playwright install chromium
  ok "Chromium listo (pnpm test:e2e)"
fi

if [ "$CHECK" -eq 1 ]; then
  step "Comprobaciones"
  pnpm check
  pnpm lint
  pnpm test
  ok "check, lint y pruebas unitarias en verde"
fi

printf '\n\033[1;32mListo.\033[0m  pnpm dev → http://127.0.0.1:5173   ·   pnpm build && pnpm preview → http://127.0.0.1:4173\n'
