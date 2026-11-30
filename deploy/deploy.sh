#!/usr/bin/env bash
# Deploy the committed code to your own server over SSH.
#   deploy/deploy.sh <ssh-host> [domain]      e.g. deploy/deploy.sh wispriya-server wispriya.in
# Needs: key-based SSH (a Host entry in ~/.ssh/config), ports 80/443 open, and the domain's
# A record pointing at the server. Copies web/server/.env over SSH; keys are never committed.
set -euo pipefail
HOST="${1:?usage: deploy/deploy.sh <ssh-host> [domain]}"
DOMAIN="${2:-wispriya.in}"
DIR='~/wispriya'
cd "$(git rev-parse --show-toplevel)"
[ -f web/server/.env ] || { echo "web/server/.env is missing"; exit 1; }

echo "==> Checking Docker on $HOST"
ssh "$HOST" 'command -v docker >/dev/null && docker compose version >/dev/null 2>&1' || {
  echo "==> Installing Docker (Ubuntu/Debian packages)"
  ssh -t "$HOST" 'sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 && sudo usermod -aG docker "$USER"'
  echo "Docker installed. Run this script again (the docker group applies on the next login)."
  exit 0
}

echo "==> Uploading code (HEAD: $(git rev-parse --short HEAD))"
ssh "$HOST" "mkdir -p $DIR/web/server"
git archive --format=tar HEAD | ssh "$HOST" "tar -x -C $DIR"
scp -q web/server/.env "$HOST:wispriya/web/server/.env"
ssh "$HOST" "chmod 600 $DIR/web/server/.env && echo DOMAIN=$DOMAIN > $DIR/.env"

echo "==> Building and starting"
ssh "$HOST" "cd $DIR && docker compose up -d --build && docker image prune -f >/dev/null"

echo "==> Health"
for i in $(seq 1 20); do
  if curl -fsS "https://$DOMAIN/api/health"; then echo; echo "Live at https://$DOMAIN"; exit 0; fi
  sleep 3
done
echo "Not answering on https://$DOMAIN yet. Check DNS, ports 80/443, and: ssh $HOST 'cd wispriya && docker compose logs --tail 50'"
