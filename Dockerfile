# syntax=docker/dockerfile:1.7
ARG NODE_IMAGE=node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9
FROM ${NODE_IMAGE} AS build

ARG T3CODE_REF=db7cba374eba1bd68f9369785812c4dacea0849a
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates git python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /src
RUN git init . \
  && git remote add origin https://github.com/pingdotgg/t3code.git \
  && git fetch --depth 1 origin "${T3CODE_REF}" \
  && git checkout --detach FETCH_HEAD \
  && test "$(git rev-parse HEAD)" = "${T3CODE_REF}"
RUN npm install --global pnpm@12.14.0 \
  && pnpm install --frozen-lockfile \
  && pnpm --filter @t3tools/web build \
  && pnpm --filter t3 build:bundle \
  && pnpm deploy --filter t3 --prod /runtime/t3

FROM ${NODE_IMAGE} AS runtime
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates tini \
  && rm -rf /var/lib/apt/lists/*

COPY --from=build --chown=node:node /runtime/t3 /opt/t3
COPY --chown=node:node manager /opt/manager

ENV NODE_ENV=production \
    T3CODE_HOME=/data \
    T3CODE_HOST=0.0.0.0 \
    T3CODE_PORT=3773 \
    T3CODE_NO_BROWSER=true \
    T3_MANAGER_PORT=8080 \
    T3_PUBLIC_ORIGIN=http://localhost:3773 \
    CODEX_HOME=/data/providers/codex \
    CLAUDE_CONFIG_DIR=/data/providers/claude \
    GROK_HOME=/data/providers/grok \
    OPENCODE_DATA_DIR=/data/providers/opencode \
    ANTIGRAVITY_DATA_DIR=/data/providers/antigravity \
    PI_CODING_AGENT_DIR=/data/providers/pi \
    PI_CODING_AGENT_SESSION_DIR=/data/providers/pi/sessions \
    XDG_DATA_HOME=/data/providers/xdg
USER node
WORKDIR /data
VOLUME ["/data"]
EXPOSE 3773 8080
ENTRYPOINT ["/usr/bin/tini", "--", "node", "/opt/manager/supervisor.mjs"]
