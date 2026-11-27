#!/usr/bin/env bash
set -euo pipefail

ref="$(sed -n 's/^ARG T3CODE_REF=//p' Dockerfile)"
temp_dir="$(mktemp -d)"
trap 'rm -rf "${temp_dir}"' EXIT
git -C "${temp_dir}" init --quiet
git -C "${temp_dir}" fetch --depth 1 https://github.com/pingdotgg/t3code.git "${ref}" --quiet
test "$(git -C "${temp_dir}" rev-parse FETCH_HEAD)" = "${ref}"
architectures="$(docker buildx imagetools inspect node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9)"
grep -q 'linux/amd64' <<<"${architectures}"
