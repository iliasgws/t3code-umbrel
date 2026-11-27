# T3 Code for Umbrel

This community App Store installs T3 Code as a persistent remote coding-agent host.

The Umbrel app opens a management console. It does not open the T3 Code editor.
The console uses Umbrel authentication. Native T3 Code clients connect to port
`3773` and use T3 Code pairing and session authentication.

After pairing, configure Codex and other agent accounts in the native client’s
**Settings → Providers** area. T3 Code uses its upstream provider installation
and authentication flows. The container persists their configuration under
`/data`.

## Contents

- `t3code`: Umbrel package
- `manager`: management-console runtime
- `Dockerfile`: reproducible T3 Code image build
- `.github/workflows`: AMD64 image publishing and checks

## Update T3 Code

1. Change `T3CODE_REF` in `Dockerfile` to a reviewed upstream commit.
2. Change the app version in `code-umbrel-t3code/umbrel-app.yml`.
3. Run `./scripts/verify-upstream.sh`.
4. Build and test the AMD64 image through the GitHub Actions workflow.

The build checks out only the pinned commit. It does not modify upstream source.

## Local test

```sh
docker build --build-arg T3CODE_REF=db7cba374eba1bd68f9369785812c4dacea0849a -t t3code-umbrel:dev .
docker compose -f test/docker-compose.yml up
```

Open `http://localhost:8173` for the management console. Pair a native client
with the link created by the console. The direct T3 Code endpoint is
`http://localhost:3773`.
