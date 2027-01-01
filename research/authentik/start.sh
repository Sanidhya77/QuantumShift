#!/bin/bash
# Starts a throwaway authentik on this computer, for tests only. Needs Docker. Writes its random passwords to tmp/authentik/env.
#
#   bash research/authentik/start.sh            start
#   bash research/authentik/start.sh stop       stop, and delete the containers, the network and the passwords
set -euo pipefail
cd "$(dirname "$0")/../.."
image=docker.io/authentik/server:2026.11.1 folder=tmp/authentik
if [ "${1:-}" = stop ]; then
  docker rm -f -v qs-authentik-server qs-authentik-worker qs-authentik-db; docker network rm qs-authentik; rm -f $folder/env; exit
fi
mkdir -p $folder; umask 077
secret() { node -e 'console.log(require("node:crypto").randomBytes(24).toString("hex"))'; }
password=$(secret)
# authentik listens on IPv6 by default, which not every Docker has. It does not start without a base address.
cat > $folder/env <<X
AUTHENTIK_POSTGRESQL__HOST=qs-authentik-db
AUTHENTIK_POSTGRESQL__NAME=authentik
AUTHENTIK_POSTGRESQL__USER=authentik
AUTHENTIK_POSTGRESQL__PASSWORD=$password
AUTHENTIK_SECRET_KEY=$(secret)$(secret)
AUTHENTIK_BOOTSTRAP_TOKEN=$(secret)
AUTHENTIK_BOOTSTRAP_PASSWORD=$(secret)
AUTHENTIK_BOOTSTRAP_EMAIL=admin@example.test
AUTHENTIK_WEB__BASE_URL=http://127.0.0.1:9000
AUTHENTIK_LISTEN__HTTP=0.0.0.0:9000
AUTHENTIK_LISTEN__HTTPS=0.0.0.0:9443
AUTHENTIK_LISTEN__METRICS=0.0.0.0:9300
AUTHENTIK_DISABLE_UPDATE_CHECK=true
AUTHENTIK_DISABLE_STARTUP_ANALYTICS=true
AUTHENTIK_ERROR_REPORTING__ENABLED=false
X
gateway=$(docker network inspect bridge --format '{{(index .IPAM.Config 0).Gateway}}')
docker network create qs-authentik > /dev/null
docker run -d --name qs-authentik-db --network qs-authentik -e POSTGRES_DB=authentik -e POSTGRES_USER=authentik -e POSTGRES_PASSWORD=$password postgres:16-alpine > /dev/null
for _ in $(seq 30); do docker exec qs-authentik-db pg_isready -q -h 127.0.0.1 -U authentik && break; sleep 1; done
for role in server worker; do
  docker run -d --name qs-authentik-$role --network qs-authentik --shm-size 512m --env-file $folder/env --add-host host.docker.internal:$gateway \
    $([ $role = server ] && echo -p 127.0.0.1:9000:9000) $image $role > /dev/null
done
echo 'authentik is starting on http://127.0.0.1:9000. The first start takes one or two minutes.'
