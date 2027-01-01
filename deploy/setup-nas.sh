#!/usr/bin/env bash
# Connects the site to a shared folder on the NAS, for "Backup to NAS". Run it on the server, without sudo:
#   ./deploy/setup-nas.sh
# It asks for the details, checks that they work, then saves them in .env. Run it again to change them.
set -euo pipefail
cd "$(dirname "$0")/.."

env_value() { { grep "^$1=" .env || true; } | tail -1 | cut -d= -f2- | tr -d '"'; }
RCLONE=$(env_value RCLONE_PATH)
[ -x "$RCLONE" ] || { echo "Set RCLONE_PATH in .env to the rclone program first."; exit 1; }

read -rp "NAS address (e.g. 192.168.1.20): " host
read -rp "Shared folder, and a folder inside it if you like (e.g. Astro or Astro/Shoots): " folder
read -rp "NAS user name: " user
read -rsp "NAS password (nothing shows as you type): " password
echo
folder=${folder#/}; folder=${folder%/}
for value in "$host" "$folder" "$user" "$password"; do
  [ -n "$value" ] || { echo "Every answer is needed. Nothing was saved."; exit 1; }
done
case "$host$folder$user" in *[\"\$\\,:]*) echo 'The address, folder and user name can'"'"'t contain " $ \ , or :. Nothing was saved.'; exit 1 ;; esac

remote=":smb,host=$host:$folder"
scrambled=$(printf '%s' "$password" | "$RCLONE" obscure -)
unset password
rc() { RCLONE_SMB_USER="$user" RCLONE_SMB_PASS="$scrambled" "$RCLONE" --config /dev/null --contimeout 8s --retries 1 --low-level-retries 2 "$@"; }

echo "Checking..."
test_file="$remote/.astro-write-test-$$"
if ! echo test | rc rcat "$test_file" || [ "$(rc cat "$test_file")" != test ]; then
  echo "That didn't work, so nothing was saved. Check the details, and that this user can write to the folder."
  exit 1
fi
rc deletefile "$test_file"

umask 077
new=$(mktemp .env.XXXXXX)
grep -vE '^NAS_(REMOTE|USER|PASSWORD)=' .env > "$new"
printf 'NAS_REMOTE="%s"\nNAS_USER="%s"\nNAS_PASSWORD="%s"\n' "$remote" "$user" "$scrambled" >> "$new"
mv "$new" .env
pm2 restart astro > /dev/null
echo "Connected. Backup to NAS is ready to use."
