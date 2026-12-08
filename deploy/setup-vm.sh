#!/usr/bin/env bash
# One-shot TemptCafe backend setup for a fresh Ubuntu 22.04/24.04 VM
# (Oracle Cloud Always Free works). Run once on the VM:
#
#   sudo bash deploy/setup-vm.sh
#
# Afterwards: open TCP 4000 in the Oracle VCN Security List, then check
#   http://<VM_PUBLIC_IP>:4000/api/health
# Re-running the script updates the code and restarts the service.
# Small 1 GB (E2.1.Micro) VMs can run out of memory building the frontend:
#   sudo SKIP_BUILD=1 bash deploy/setup-vm.sh   # API only, Vercel serves the UI
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/temptcafe}"
REPO="${REPO:-https://github.com/pozovignesh/tempt_cafe.git}"
PORT="${PORT:-4000}"
SERVICE_NAME="temptcafe"
SERVICE_USER="${SUDO_USER:-root}"

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo: sudo bash deploy/setup-vm.sh" >&2
  exit 1
fi
if [ "$SERVICE_USER" = "root" ]; then
  echo "warning: SUDO_USER unset, the app will run as root" >&2
fi

echo "==> Installing base packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y git curl ca-certificates

echo "==> Installing Node.js 22 (if needed)"
NODE_MAJOR="$(node -v 2>/dev/null | sed -E 's/^v([0-9]+).*/\1/' || echo 0)"
if [ "${NODE_MAJOR:-0}" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node -v && npm -v

echo "==> Fetching code into $APP_DIR"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch --all --prune
  git -C "$APP_DIR" reset --hard origin/main
else
  mkdir -p "$(dirname "$APP_DIR")"
  git clone "$REPO" "$APP_DIR"
fi

echo "==> Installing dependencies"
cd "$APP_DIR"
npm ci
if [ "${SKIP_BUILD:-0}" = "1" ]; then
  echo "    SKIP_BUILD=1, skipping the frontend build (API only)"
else
  npm run build
fi

echo "==> Writing $APP_DIR/.env"
if [ ! -f "$APP_DIR/.env" ]; then
  {
    echo "PORT=$PORT"
    echo "AUTH_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
    echo "CRON_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  } > "$APP_DIR/.env"
  chmod 600 "$APP_DIR/.env"
  echo "    created with fresh random secrets"
else
  echo "    kept existing .env"
fi

echo "==> Writing systemd service"
cat > "/etc/systemd/system/$SERVICE_NAME.service" <<UNIT
[Unit]
Description=TemptCafe POS backend
After=network.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$APP_DIR
EnvironmentFile=$APP_DIR/.env
ExecStart=$(command -v node) --no-warnings server/index.mjs
Restart=always
RestartSec=5
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
UNIT

mkdir -p "$APP_DIR/data" "$APP_DIR/backups"
chown -R "$SERVICE_USER":"$SERVICE_USER" "$APP_DIR"

systemctl daemon-reload
systemctl enable "$SERVICE_NAME"
systemctl restart "$SERVICE_NAME"

echo "==> Opening TCP $PORT in the VM firewall"
if command -v iptables >/dev/null 2>&1; then
  if ! iptables -C INPUT -p tcp --dport "$PORT" -j ACCEPT 2>/dev/null; then
    iptables -I INPUT 6 -p tcp --dport "$PORT" -j ACCEPT
    command -v netfilter-persistent >/dev/null 2>&1 && netfilter-persistent save || true
  fi
fi

echo "==> Daily backup (03:10) and 30-day bill prune (04:10)"
CRON_LINE_BACKUP="10 3 * * * cd $APP_DIR && $(command -v npm) run db:backup >> $APP_DIR/backups/cron.log 2>&1"
CRON_LINE_PRUNE="10 4 * * * cd $APP_DIR && $(command -v npm) run db:prune >> $APP_DIR/backups/cron.log 2>&1"
( crontab -u "$SERVICE_USER" -l 2>/dev/null | grep -v "db:backup\|db:prune" || true
  echo "$CRON_LINE_BACKUP"
  echo "$CRON_LINE_PRUNE" ) | crontab -u "$SERVICE_USER" -

sleep 3
systemctl --no-pager --lines=5 status "$SERVICE_NAME" || true

PUBLIC_IP="$(curl -fsS --max-time 5 https://ifconfig.me 2>/dev/null || echo '<VM_PUBLIC_IP>')"
echo
echo "Done. Backend should answer at: http://$PUBLIC_IP:$PORT/api/health"
echo "Still required: allow TCP $PORT in the Oracle VCN Security List (ingress 0.0.0.0/0)."
echo "Then set VITE_API_BASE=http://$PUBLIC_IP:$PORT in Vercel and redeploy."
