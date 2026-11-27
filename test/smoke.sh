#!/usr/bin/env bash
set -euo pipefail

image="${1:-t3code-umbrel:dev}"
name="t3code-umbrel-smoke-$$"
trap 'docker rm -f "${name}" >/dev/null 2>&1 || true' EXIT

docker run --detach --rm --name "${name}" \
  -e T3_PUBLIC_ORIGIN=http://127.0.0.1:3773 \
  -p 18173:8080 -p 13773:3773 \
  "${image}" >/dev/null

for attempt in $(seq 1 60); do
  if curl --fail --silent http://127.0.0.1:18173/api/status >/tmp/t3code-status.json; then
    break
  fi
  if [ "${attempt}" = 60 ]; then
    docker logs "${name}"
    exit 1
  fi
  sleep 1
done

curl --fail --silent -X POST "http://127.0.0.1:18173/api/pairing-links?label=smoke-test" \
  >/tmp/t3code-pairing.json
grep -q 'pairingUrl\|credential' /tmp/t3code-pairing.json
curl --fail --silent http://127.0.0.1:18173/api/pairing-links >/tmp/t3code-pairing-links.json
grep -q 'smoke-test' /tmp/t3code-pairing-links.json

curl --fail --silent -X PUT http://127.0.0.1:18173/api/settings/server-name \
  -H 'content-type: application/json' \
  --data '{"serverName":"Umbrel OS"}' >/tmp/t3code-settings.json

docker restart "${name}" >/dev/null
for attempt in $(seq 1 60); do
  if curl --fail --silent http://127.0.0.1:18173/api/pairing-links >/tmp/t3code-pairing-links.json; then
    break
  fi
  if [ "${attempt}" = 60 ]; then
    docker logs "${name}"
    exit 1
  fi
  sleep 1
done
grep -q 'smoke-test' /tmp/t3code-pairing-links.json
curl --fail --silent http://127.0.0.1:18173/api/settings >/tmp/t3code-settings.json
grep -q '"serverName":"Umbrel OS"' /tmp/t3code-settings.json
