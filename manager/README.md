# Management console

The console is an Umbrel-authenticated administrative surface. It calls only
T3 Code's native CLI control plane:

- `t3 auth pairing create`, `list`, and `revoke`
- `t3 auth session list` and `revoke`
- `t3 auth connect-device list`, `approve`, and `revoke`

It does not read T3 Code's database or mint its own credentials. Provider sign-in
stays in the paired T3 Code client, where upstream supports Codex OAuth, API keys,
and the other provider-specific flows. T3 Code stores these credentials under the
persisted `/data` directory.
