# DPDPA scan runner

Ephemeral scanner process used by the orchestrator. It clones a repository,
runs the pinned Semgrep, Checkov and Gitleaks binaries, normalises their
findings, posts signed batches to the orchestrator and sends a signed completion
callback. The checkout is deleted on every exit path.

The runner never sends raw file contents. Findings carry a hash and redacted
evidence only, and the inventory report is bounded to contract-shaped tokens.

## Prerequisites

- Python 3.12 and `git`
- Docker for the container workflow below
- Scanner binaries at the pinned versions in
  `src/scan_runner/versions.py` (Semgrep `1.95.0`, Checkov `3.2.0`, Gitleaks
  `8.21.0`) when running from source
- Network access to clone `REPO_URL` and reach `ORCHESTRATOR_URL`
- A scan row created by the orchestrator for the same `SCAN_ID` and `ORG_ID`

## Configuration

Required environment variables:

| Variable            | Purpose                                                  |
| ------------------- | -------------------------------------------------------- |
| `SCAN_ID`           | Scan UUID used in callback URLs                          |
| `ORCHESTRATOR_URL`  | Internal orchestrator base URL                           |
| `CALLBACK_HMAC_KEY` | Secret used to sign callback bodies                      |
| `INTERNAL_KEY`      | Shared key for internal route authentication             |
| `ORG_ID`            | Organisation ID sent in signed callbacks                 |
| `REPO_URL`          | Repository URL to scan                                   |
| `REPO_REF`          | Git ref to check out                                     |
| `WORKSPACE`         | Temporary checkout directory, deleted when the run exits |

Optional tuning variables (defaults in `src/scan_runner/config.py`):

| Variable              | Default | Purpose                                   |
| --------------------- | ------- | ----------------------------------------- |
| `TIMEOUT_CLONE`       | `300`   | Clone timeout, seconds                    |
| `TIMEOUT_SEMGREP`     | `180`   | Semgrep timeout, seconds                  |
| `TIMEOUT_CHECKOV`     | `120`   | Checkov timeout, seconds                  |
| `TIMEOUT_GITLEAKS`    | `60`    | Gitleaks timeout, seconds                 |
| `MAX_WORKSPACE_BYTES` | 6 GiB   | Workspace size cap reported on completion |
| `CALLBACK_BATCH_SIZE` | `500`   | Findings per signed batch                 |
| `CALLBACK_MAX_BYTES`  | 1 MiB   | Maximum size of a signed batch            |
| `LOG_LEVEL`           | `INFO`  | Python log level                          |

`CALLBACK_HMAC_KEY` must match the orchestrator's `ORCHESTRATOR_HMAC_KEY`, and
`INTERNAL_KEY` must match `ORCHESTRATOR_INTERNAL_KEY`. Generate long random
values; never commit them or echo them in logs.

## Run with Docker (recommended)

The image bundles the three scanners, `git`, the DPDPA Semgrep rule packs and the
installed `run-scan` entry point.

```sh
docker build -f docker/scan-runner.Dockerfile -t dpdpa/scan-runner:local .

docker run --rm \
  -e SCAN_ID="$SCAN_ID" \
  -e ORCHESTRATOR_URL="$ORCHESTRATOR_URL" \
  -e CALLBACK_HMAC_KEY="$CALLBACK_HMAC_KEY" \
  -e INTERNAL_KEY="$INTERNAL_KEY" \
  -e ORG_ID="$ORG_ID" \
  -e REPO_URL="$REPO_URL" \
  -e REPO_REF="$REPO_REF" \
  dpdpa/scan-runner:local
```

The image runs as UID/GID `10001`, sets `WORKSPACE=/workspace` and deletes that
directory before exiting, so no volume is required. If you bind-mount a host
directory to `/workspace`, make it writable by UID `10001`; the runner removes
everything inside it.

Verify an image locally with the bundled smoke check:

```sh
docker run --rm dpdpa/scan-runner:local smoke-scan-runner
```

## Run from source

```sh
cd apps/scan-runner
python -m venv .venv
. .venv/bin/activate
python -m pip install -e '.[dev]'
```

Install the pinned scanner CLIs on `PATH`, then point Semgrep at the rule packs.
Without `SEMGREP_RULES` Semgrep falls back to registry rules that do not map to
DPDPA controls.

```sh
REPO_ROOT=$(git rev-parse --show-toplevel)
export SEMGREP_RULES="$REPO_ROOT/packages/rule-packs/semgrep/dpdpa.yaml,$REPO_ROOT/packages/rule-packs/custom/semgrep/dpdpa-v2-web.yaml"

export SCAN_ID=...
export ORCHESTRATOR_URL=http://localhost:3001
export CALLBACK_HMAC_KEY=...
export INTERNAL_KEY=...
export ORG_ID=...
export REPO_URL=https://github.com/example/repository.git
export REPO_REF=main
export WORKSPACE=/tmp/dpdpa-work-$$
run-scan
```

The process exits `0` on a normal run (a scanner `failed` status is recorded in
the completion payload and is not fatal), `1` when a scanner times out or the
inventory analyzer exceeds its remaining budget, and `2` when configuration
validation fails. The completion callback is sent before a non-zero exit.

## Callback and HMAC notes

The runner calls three internal endpoints:

- `POST /internal/v1/scans/{SCAN_ID}/progress` when cloning finishes
- `POST /internal/v1/scans/{SCAN_ID}/findings` for each signed findings batch
- `POST /internal/v1/scans/{SCAN_ID}/complete` with scanner statuses, repo facts
  and the bounded inventory report

Each request sends `X-Internal-Key`, `X-Internal-Timestamp`, `X-Org-Id` and
`X-Request-Id`. The signature is the hex HMAC-SHA256 of
`"{timestamp}.{body}"` keyed with `CALLBACK_HMAC_KEY`, where `body` is compact
JSON with sorted keys. The orchestrator rejects a wrong key, an unknown scan, or
a timestamp outside its skew window, so keep the two services' clocks in sync.

A lost progress callback is non-fatal. A rejected findings or completion
callback is fatal to that stage: the orchestrator will not have the data it
needs to score the scan.

## Workspace lifecycle

`WORKSPACE` is created for the clone and removed in a `finally` block, including
on scanner errors and timeouts. Treat it as disposable and never point it at a
directory that contains data you want to keep.

## Troubleshooting

| Symptom                                        | Likely cause and fix                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| `configuration error: Required environment...` | A required variable is unset or empty. Set all variables in the table above.          |
| `clone failed` or `clone timed out`            | Bad `REPO_REF`, no network, or missing credentials for a private repository.          |
| Scanner reports `failed` or `timed_out`        | Binary missing/wrong version, or the stage exceeded its timeout. Check `LOG_LEVEL`.   |
| Callback answers `401`                         | `CALLBACK_HMAC_KEY`/`INTERNAL_KEY` mismatch, or clock skew beyond the allowed window. |
| Callback answers `404` or `409`                | Scan or org unknown, or the scan is not in a state that accepts callbacks.            |
| Semgrep finds nothing                          | `SEMGREP_RULES` is unset, so the DPDPA rule packs were not loaded.                    |
| Container cannot write `/workspace`            | A bind mount is owned by another UID; chown it to `10001:10001`.                      |
