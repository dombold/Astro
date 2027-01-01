#!/usr/bin/env bash
# One-time server setup: folders, database, .env, nginx and the HTTPS certificate.
# Run with sudo on the server. Safe to re-run: it keeps an existing .env and nginx site.
set -euo pipefail

DOMAIN=astro.dombold.com
APP_USER=${SUDO_USER:?Run this with sudo from the account that will run the app}
APP_DIR=/home/dombold/Astro
STORAGE_DIR=/srv/astro-storage
SITE=/etc/nginx/sites-available/$DOMAIN

[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }

echo "--- folders ---"
install -d -o "$APP_USER" -g "$APP_USER" -m 755 "$APP_DIR"
install -d -o "$APP_USER" -g "$APP_USER" -m 700 "$STORAGE_DIR"

if [ -f "$APP_DIR/.env" ]; then
  echo "--- .env exists: database left alone ---"
else
  echo "--- database ---"
  DB_PASSWORD=$(openssl rand -hex 24)
  cd /
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'astro') THEN CREATE ROLE astro LOGIN; END IF;
END \$\$;
ALTER ROLE astro PASSWORD '$DB_PASSWORD';
SQL
  [ "$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'astro'")" = 1 ] ||
    sudo -u postgres createdb -O astro astro
  install -o "$APP_USER" -g "$APP_USER" -m 600 /dev/null "$APP_DIR/.env"
  cat > "$APP_DIR/.env" <<ENV
DATABASE_URL="postgresql://astro:$DB_PASSWORD@localhost:5432/astro"
SESSION_SECRET="$(openssl rand -hex 32)"
STORAGE_DIR="$STORAGE_DIR"
ENV
fi

if [ -f "$SITE" ]; then
  echo "--- nginx site exists: left alone ---"
else
  echo "--- nginx ---"
  cat > "$SITE" <<'NGINX'
# /etc/nginx/sites-available/astro.dombold.com (certbot adds the HTTPS parts)
server {
    listen 80;
    server_name astro.dombold.com;
    include snippets/block-probes.conf;

    # Uploads arrive in 8 MB chunks (CHUNK_BYTES in lib/files.ts).
    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:3003;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Stream multi-gigabyte downloads instead of spooling them to disk.
        proxy_max_temp_file_size 0;
        # Making previews of a very large TIFF can take a while.
        proxy_read_timeout 300s;
    }
}
NGINX
fi
ln -sfn "$SITE" "/etc/nginx/sites-enabled/$DOMAIN"
nginx -t
systemctl reload nginx

echo "--- certificate ---"
certbot --nginx -d "$DOMAIN" --redirect --non-interactive --keep-until-expiring

echo "Done. The site answers 502 until the app itself is deployed."
