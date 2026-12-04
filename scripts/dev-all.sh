#!/usr/bin/env bash
# Hammasini bitta terminalda: Redis + API (4100) + admin (5180) + sayt (5190).
# Ctrl+C — hammasini to'xtatadi (Redis'ni ham, agar uni shu skript yoqqan bo'lsa).
set -euo pipefail
cd "$(dirname "$0")/.."

read_env() { grep -E "^$1=" .env | head -1 | cut -d= -f2-; }
redis_port="$(read_env REDIS_PORT)"
redis_port="${redis_port:-6380}"

port_open() { (exec 3<>"/dev/tcp/${2:-127.0.0.1}/$1") 2>/dev/null; }

busy=()
for port in 4100 5180 5190; do
  if port_open "$port"; then busy+=("$port"); fi
done
if (( ${#busy[@]} > 0 )); then
  echo "✗ Port band: ${busy[*]} — loyiha boshqa terminalda allaqachon ishlayapti." >&2
  echo "  O'sha terminalda Ctrl+C bosing yoki: fuser -k ${busy[*]/%//tcp}" >&2
  exit 1
fi

redis_pid=""
cleanup() {
  if [[ -n "$redis_pid" ]]; then
    kill "$redis_pid" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

if port_open "$redis_port"; then
  echo "✓ Redis allaqachon ishlayapti (port $redis_port)"
else
  mkdir -p .data
  bash scripts/dev-redis.sh > .data/redis.log 2>&1 &
  redis_pid=$!
  for _ in $(seq 1 40); do
    port_open "$redis_port" && break
    sleep 0.25
  done
  if ! port_open "$redis_port"; then
    echo "✗ Redis ishga tushmadi — .data/redis.log ni qarang" >&2
    exit 1
  fi
  echo "✓ Redis ishga tushdi (port $redis_port)"
fi

# DATABASE_URL=postgresql://user:pass@HOST:PORT/db — host va portni ajratib tekshiramiz.
db_hostport="$(read_env DATABASE_URL | sed -E 's#^[^@]*@([^/?]+).*#\1#')"
db_host="${db_hostport%:*}"
db_port="${db_hostport##*:}"
if ! port_open "${db_port:-5432}" "$db_host"; then
  echo "⚠ Postgres ($db_hostport) javob bermayapti — gavhar-postgres konteyneri yoqilganmi?" >&2
fi

cat <<'INFO'

  API        →  http://localhost:4100
  Admin      →  http://localhost:5180
  Veb-sayt   →  http://localhost:5190

  To'xtatish: Ctrl + C

INFO

pnpm -r --parallel run dev
