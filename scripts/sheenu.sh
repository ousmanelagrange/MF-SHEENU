#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

LOGDIR="$ROOT/.local-logs"
mkdir -p "$LOGDIR"

lan_ip() {
  ip -4 -o addr show scope global 2>/dev/null | awk '{print $4}' | cut -d/ -f1 \
    | grep -E '^(192\.168\.|10\.)' | head -n 1 || true
}

port_pid() {
  ss -ltnp "sport = :$1" 2>/dev/null | grep -o 'pid=[0-9]*' | tail -n 1 | cut -d= -f2 || true
}

wait_port() {
  local i
  for i in $(seq 1 90); do
    [ -n "$(port_pid "$1")" ] && return 0
    sleep 1
  done
  return 1
}

stop_port() {
  local pid
  pid="$(port_pid "$1")"
  if [ -n "$pid" ]; then
    kill -TERM -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
  fi
}

write_env() {
  local ip="$1"
  python3 - "$ROOT" "$ip" <<'PY'
import pathlib, re, sys
root = pathlib.Path(sys.argv[1])
ip = sys.argv[2]

def replace(path, prefix, value):
    p = root / path
    lines = p.read_text().splitlines()
    for i, line in enumerate(lines):
        if re.match(r'^' + re.escape(prefix) + r'=', line):
            lines[i] = prefix + '=' + value
            break
    else:
        lines.append(prefix + '=' + value)
    p.write_text('\n'.join(lines) + '\n')

origins = ','.join([
    'http://localhost:5173', 'http://127.0.0.1:5173',
    'http://localhost:5174', 'http://127.0.0.1:5174',
    'http://localhost:8081', 'http://localhost:19006',
    f'http://{ip}:5174', f'http://{ip}:8081', f'http://{ip}:19006',
])
replace('api/.env', 'CORS_ORIGINS', origins)
replace('api/.env', 'PUBLIC_WEB_URL', f'http://{ip}:5174')
replace('api/.env', 'PUBLIC_API_URL', f'http://{ip}:8000')
replace('web/.env', 'VITE_API_URL', f'http://{ip}:8000')
replace('mobile/.env', 'EXPO_PUBLIC_API_URL', f'http://{ip}:8000')
PY
}

configure() {
  local ip was_api was_web was_mobile
  ip="$(lan_ip)"
  if [ -z "$ip" ]; then
    echo "IP LAN introuvable : renseigner EXPO_PUBLIC_API_URL manuellement dans mobile/.env." >&2
    exit 1
  fi
  was_api="$(port_pid 8000)"
  was_web="$(port_pid 5174)"
  was_mobile="$(port_pid 8081)"
  write_env "$ip"
  if [ -n "$was_api" ]; then stop_port 8000; fi
  if [ -n "$was_web" ]; then stop_port 5174; fi
  if [ -n "$was_mobile" ]; then stop_port 8081; fi
  sleep 2
  if [ -n "$was_api" ]; then start_api; fi
  if [ -n "$was_web" ]; then start_web; fi
  if [ -n "$was_mobile" ]; then start_mobile; fi
  echo "Configuration LAN appliquée : $ip"
}

start_api() {
  if [ -n "$(port_pid 8000)" ]; then echo "API déjà démarrée."; return; fi
  (
    cd api
    setsid env $(grep -v '^#' .env | grep -v '^$' | xargs) \
      .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 \
      </dev/null > "$LOGDIR/api.log" 2>&1 &
    disown
  )
  wait_port 8000 || { echo "Échec démarrage API : $LOGDIR/api.log" >&2; exit 1; }
  echo "API démarrée sur 8000."
}

start_web() {
  if [ -n "$(port_pid 5174)" ]; then echo "Web déjà démarré."; return; fi
  (
    cd web
    setsid npm run dev -- --host 0.0.0.0 --port 5174 --strictPort \
      </dev/null > "$LOGDIR/web.log" 2>&1 &
    disown
  )
  wait_port 5174 || { echo "Échec démarrage web : $LOGDIR/web.log" >&2; exit 1; }
  echo "Web démarré sur 5174."
}

start_mobile() {
  if [ -n "$(port_pid 8081)" ]; then echo "Mobile Expo déjà démarré."; return; fi
  (
    cd mobile
    setsid env CI=1 EXPO_NO_TELEMETRY=1 npx expo start --web --port 8081 \
      </dev/null > "$LOGDIR/mobile.log" 2>&1 &
    disown
  )
  wait_port 8081 || { echo "Échec démarrage Expo : $LOGDIR/mobile.log" >&2; exit 1; }
  echo "Mobile Expo démarré sur 8081."
}

setup_backend() {
  if command -v python3.12 >/dev/null 2>&1; then
    local py=python3.12
  elif [ -x "$HOME/.local/bin/python3.12" ]; then
    local py="$HOME/.local/bin/python3.12"
  else
    echo "Python 3.12 requis : python -m pip install --user uv && uv python install 3.12" >&2
    exit 1
  fi
  docker compose up -d db
  until docker compose exec -T db pg_isready -U postgres -d postgres >/dev/null 2>&1; do
    sleep 1
  done
  [ -f api/.env ] || cp api/.env.example api/.env
  [ -f web/.env ] || cp web/.env.example web/.env
  [ -f mobile/.env ] || cp mobile/.env.example mobile/.env
  [ -d api/.venv ] || "$py" -m venv api/.venv
  api/.venv/bin/python -m pip install -q -r api/requirements-dev.txt
  (cd api && .venv/bin/alembic upgrade head)
  (cd api && DATABASE_URL='postgresql+psycopg://lignee:lignee@localhost:5433/lignee_test' .venv/bin/alembic upgrade head)
  (cd api && .venv/bin/python -m scripts.seed_demo)
  [ -d web/node_modules ] || (cd web && npm ci)
  [ -d mobile/node_modules ] || (cd mobile && npm ci)
}

case "${1:-status}" in
  setup)
    setup_backend
    configure
    start_api
    start_web
    start_mobile
    "$0" status
    ;;
  start)
    docker compose up -d db
    configure
    start_api
    start_web
    start_mobile
    "$0" status
    ;;
  stop)
    stop_port 8000
    stop_port 5174
    stop_port 8081
    echo "API, web et mobile arrêtés (PostgreSQL reste démarré)."
    ;;
  restart)
    "$0" stop
    "$0" start
    ;;
  configure)
    configure
    ;;
  status)
    for p in 8000 5174 8081 5433; do
      printf 'port %-5s : %s\n' "$p" "$(port_pid "$p" || echo arrêté)"
    done
    docker compose ps
    "$0" url
    ;;
  url)
    ip="$(lan_ip)"
    printf 'API locale   : http://localhost:8000/docs\n'
    printf 'API téléphone: http://%s:8000/docs\n' "$ip"
    printf 'Web PC       : http://localhost:5174\n'
    printf 'Web téléphone: http://%s:5174\n' "$ip"
    printf 'Mobile Expo  : http://%s:8081\n' "$ip"
    printf 'Compte démo  : demo@lignee.app / Njoya2026!\n'
    ;;
  test)
    ip="$(lan_ip)"
    for target in "127.0.0.1" "$ip"; do
      code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://$target:8000/health" || true)
      printf 'health  %-16s : %s\n' "$target" "$code"
      code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 -X POST "http://$target:8000/api/v1/auth/login" -H 'Content-Type: application/json' -d '{"login":"demo@lignee.app","password":"Njoya2026!"}' || true)
      printf 'login   %-16s : %s\n' "$target" "$code"
    done
    ;;
  logs)
    case "${2:-api}" in
      api) tail -n 100 "$LOGDIR/api.log" ;;
      web) tail -n 100 "$LOGDIR/web.log" ;;
      mobile) tail -n 100 "$LOGDIR/mobile.log" ;;
      *) echo "logs api|web|mobile" >&2; exit 1 ;;
    esac
    ;;
  *)
    echo "Usage: $0 {setup|start|stop|restart|configure|status|url|test|logs api|web|mobile}" >&2
    exit 1
    ;;
esac
