#!/usr/bin/env bash
set -euo pipefail
[[ "$(id -u)" -eq 0 ]] || { echo "Exécuter avec sudo" >&2; exit 1; }

: "${WEB_DOMAIN:?WEB_DOMAIN est requis}"
: "${API_DOMAIN:?API_DOMAIN est requis}"
WEB_DOMAIN=$(printf '%s' "$WEB_DOMAIN" | sed -E 's#^https?://##; s#/.*$##')
API_DOMAIN=$(printf '%s' "$API_DOMAIN" | sed -E 's#^https?://##; s#/.*$##')
WEB_PORT="${SHEENU_WEB_PORT:-9100}"
API_PORT="${SHEENU_API_PORT:-9101}"
[[ "$WEB_DOMAIN" =~ ^[A-Za-z0-9.-]+$ && "$API_DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || {
  echo "Domaines invalides" >&2
  exit 1
}

CADDYFILE=/etc/caddy/Caddyfile
[[ -f "$CADDYFILE" ]] || { echo "$CADDYFILE introuvable" >&2; exit 1; }
BACKUP="/etc/caddy/Caddyfile.sheenu.$(date +%Y%m%d%H%M%S)"
cp "$CADDYFILE" "$BACKUP"

TMP=$(mktemp)
python3 - "$CADDYFILE" "$TMP" "$WEB_DOMAIN" "$API_DOMAIN" "$WEB_PORT" "$API_PORT" <<'PY'
import re
import sys

source, target, web, api, web_port, api_port = sys.argv[1:]
text = open(source, encoding="utf-8").read()
block = (
    "# BEGIN SHEENU Manicouagan\n"
    f"{web} {{\n"
    "  encode zstd gzip\n"
    f"  reverse_proxy 127.0.0.1:{web_port}\n"
    "}\n\n"
    f"{api} {{\n"
    "  encode zstd gzip\n"
    f"  reverse_proxy 127.0.0.1:{api_port}\n"
    "}\n"
    "# END SHEENU Manicouagan\n"
)
pattern = r"# BEGIN SHEENU Manicouagan.*?# END SHEENU Manicouagan\n?"
if re.search(pattern, text, re.S):
    text = re.sub(pattern, block.rstrip() + "\n", text, flags=re.S)
else:
    if not text.endswith("\n"):
        text += "\n"
    text += "\n" + block
open(target, "w", encoding="utf-8").write(text)
PY

install -m 0644 "$TMP" "$CADDYFILE"
rm -f "$TMP"
caddy validate --config "$CADDYFILE"
systemctl reload caddy
echo "Caddy rechargé : https://$WEB_DOMAIN et https://$API_DOMAIN"
