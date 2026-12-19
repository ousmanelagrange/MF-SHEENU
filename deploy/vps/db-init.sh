#!/bin/sh
set -eu
: "${POSTGRES_ADMIN_PASSWORD:?POSTGRES_ADMIN_PASSWORD est requis}"
: "${POSTGRES_APP_PASSWORD:?POSTGRES_APP_PASSWORD est requis}"
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v db_name="$POSTGRES_DB" \
  -v app_user="${POSTGRES_APP_USER:-lignee}" \
  -v app_password="$POSTGRES_APP_PASSWORD" <<'SQL'
CREATE ROLE :"app_user" LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
ALTER DATABASE :"db_name" OWNER TO :"app_user";
GRANT ALL ON SCHEMA public TO :"app_user";
SQL
