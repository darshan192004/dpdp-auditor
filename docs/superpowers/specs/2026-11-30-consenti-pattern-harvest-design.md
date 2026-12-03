# Consenti pattern harvest — design

- Date: 2026-11-30
- Status: Approved for planning (design sections §1–§3 approved)
- Branch: `design/consenti-pattern-harvest` (design doc only; no implementation in this PR)
- Feature gate: existing `dpdpa_readiness_v2`; no new flag

## 1. Context and discovery

`santoshe61/consenti` (Apache-2.0) was evaluated as a spike. Its `@consenti/scanner` is a
Playwright CLI that crawls a **live URL** under three consent states and emits compliance
verdicts. It is not a fit for this project's source-repository scanner: different input, a larger
privacy surface (cookie/storage values, headers, inline scripts, screenshots), and verdict
language that cannot be rendered here.

The spike did identify reusable **static pattern data**:

| Upstream file | Entries | Local use |
| --- | --- | --- |
| `packages/utils/src/tracker-knowledge-base.ts` | 143 tracker name patterns | Cookie/storage-key matchers |
| `apps/scanner/source-data/domains.ts` | 103 domain suffixes | Script/request-host vendor matchers |
| `apps/scanner/src/button-labels.ts` | 4 multi-locale label lists | Internal CMP detection regexes |

Local discovery that shapes the design:

- `packages/contracts/src/pack-v2.ts` already reserves `sdk_init_scan`, `cookie_scan`, `cmp_scan`
  in `INVENTORY_MODULE_KEYS`, and `packages/rule-packs/v2/detectors.yaml` already declares them
  with control refs. The scan-runner implements only the original four detectors.
- The placeholder catalogs are tiny: `cookie_catalog.yaml` (5 keys), `sdk_catalog.yaml` (3),
  `cmp_catalog.yaml` (4). Consenti's data is a genuine enrichment.
- `apps/orchestrator/src/modules/scoring/inventory-evidence.ts` hard-gates on
  `inventory-1.0.0`, only handles `positive`/`absence` modes, and fires absence rules only when a
  narrow `needSignals` allowlist (`pii_field.`, `consent_gate`, `privacy_notice_link`) is present.
- Cookie and CMP controls currently rely on Semgrep `violation` rules; SDK and PII-literal
  controls use inventory `absence` rules.

## 2. Goals

- Implement the three already-declared detectors using consenti-derived static patterns.
- Make their signals count through the existing **need-signal** mechanism, so existing absence
  gaps fire when relevant code is present.
- Keep the evidence-confidence story honest: no `inferred` signal may satisfy a `direct` rule.

## 3. Non-goals

- Consenti's scanner CLI, browser engine, consent-state crawler, screenshots, or report generator.
- Consenti's compliance groups, DPDPA config validators, or any verdict/attestation language.
- Any change to `controls.yaml`, control semantics, scoring weights, or the pack version.
- No new controls, DB migration, `infra/` change, gVisor change, or deploy.
- No scanning of repositories beyond the two existing pilots (`Improwised/jovVix`,
  `expressjs/express`).

## 4. Success criteria

- Detectors emit bounded, deterministic, canonical tokens on fixtures.
- Existing absence rules fire once the new need signals are present.
- No matched source text, cookie value, inline script content, or file content appears in any
  emitted field, finding, or export.
- No forbidden verdict strings appear in rendered output.
- Missing evidence stays excluded from scoring and never becomes `PASS`.
- `inventory-1.0.0` reports remain readable; all existing test suites pass.

## 5. Data provenance and licensing

- Copy **pattern data only**, never consenti implementation code.
- Store a dated, pinned derived snapshot under
  `apps/scan-runner/src/scan_runner/dpdp_inventory/consenti_patterns.py`, with a header citing the
  upstream files, commit/date, and Apache-2.0 license.
- Add root-level `THIRD_PARTY_NOTICES.md` stating: consenti, Apache-2.0, upstream URL, and that
  patterns were adapted. Upstream has no NOTICE file; no notice content needs propagation.
- Vendor/category strings become human-readable catalog labels only. They are not legal
  conclusions and carry no verdict wording.
- The scan-runner has no runtime dependency on consenti and makes no network calls.

## 6. Detector design

All three detectors follow the existing `schema_scan.py` shape: `iter_files(root)` +
`read_lines(path)`, deadline check via `time.monotonic()`, dedupe by `(relative, line, token)`,
`MAX_SIGNALS_PER_MODULE` cap, and `ModuleResult(key, signals, "completed" | "skipped")`. Patterns
are compiled once at import into one combined regex per detector — no per-line recompilation.

| Detector | Matchers | Emitted token | Kind |
| --- | --- | --- | --- |
| `sdk_init_scan` | vendor synonyms from the 103 domain suffixes plus existing `sdk_catalog.yaml` init keys | `sdk_init.<slug>` | `symbol` |
| `cookie_scan` | 143 tracker name patterns | `cookie.<slug>` | `field` |
| `cmp_scan` | 4 multi-locale label lists plus CMP vendor domains | `cmp.<slug>` | `config` |

Rules for emitted tokens:

- `<slug>` comes from a fixed allowlist in `consenti_patterns.py`: the pattern's vendor slug when
  one exists, otherwise its category slug, normalised to lowercase with underscores. It is never
  the raw matched string. Slugs conform to `TOKEN_PATTERN` (`[A-Za-z0-9_.:/-]{1,120}`).
- Multi-locale labels are internal matchers only; unicode cannot satisfy `TOKEN_PATTERN` and is
  never emitted.
- Path and line are emitted as today; no snippet, value, or content field is added.
- Each detector is registered in `analyzer.py` `_DETECTORS` and reports its own detector status.
- If the deadline or cap is reached, the detector returns `skipped`/`completed` with the signals
  gathered so far, exactly like the existing four.

## 7. Evidence wiring (Approach A — need signals only)

In `inventory-evidence.ts`:

1. Extend the `needSignals` predicate with prefixes `sdk_init.`, `cookie.`, and `cmp.`.
2. Add an explicit **need-scope map** from need-token prefix to the detector IDs whose *absence*
   rules become eligible:

   | Need prefix | Enables absence rule for |
   | --- | --- |
   | `sdk_init.` | `sdk_init_scan` → `DPDPA-6-SDK-01` (`sdk_purpose`) |
   | `cookie.` | `header_scan` → `DPDPA-8.4-SESSION-01` (`session_secure`) |
   | `cmp.` | `form_scan` → `DPDPA-6-CONSENTGATE-01` (`consent_gate`) |

3. Keep the existing `needDetectors.has(rule.detector)` check and the `artefact_scan` special case
   unchanged. The map only widens which detectors count as "needed"; it does not create evidence.
4. Do **not** add any new positive rule, change any `direct` confidence rule, or alter weights.
   New signals can never satisfy a positive/`direct` rule.
5. Sort and fingerprint findings exactly as today, preserving deterministic output.

Effect: a repo containing tracker SDK initialisation now triggers the existing `sdk_purpose`
absence gap; cookie usage triggers the existing session-hardening absence gap; CMP usage triggers
the existing consent-gate absence gap. Each gap still requires the actual positive token to be
absent, so missing evidence is never treated as a pass.

## 8. Versioning

Bump the inventory report version from `inventory-1.0.0` to `inventory-1.1.0` and accept both:

- `apps/scan-runner/src/scan_runner/dpdp_inventory/analyzer.py`: `INVENTORY_VERSION`.
- `apps/scan-runner/src/scan_runner/cli.py`: emitted and validated version.
- `packages/contracts/src/pack-v2.ts`: add an `inventory-1.1.0` constant; keep `INVENTORY_V1_VERSION`.
- `apps/orchestrator/src/modules/scans/scan.schemas.ts`: accept both versions.
- `apps/orchestrator/src/modules/scoring/inventory-evidence.ts` and
  `apps/orchestrator/src/modules/scoring/scan-scoring.service.ts`: accept both versions.

The pack version stays `dpdpa-2026.11.0`; `controls.yaml` and the manifest checksum are unchanged.

## 9. Testing and verification

- **Scan-runner fixtures:** new fixture files with tracker names, SDK init calls, and CMP labels;
  assert canonical tokens, deterministic ordering, no matched values, deadline skip, and cap.
- **Contracts:** `inventory-1.1.0` accepted; `inventory-1.0.0` still accepted; existing module keys
  validate without schema changes.
- **Orchestrator:** `inventory-evidence.test.ts` cases for each need prefix triggering only its
  mapped absence rule; positive/`direct` rules unchanged; no forbidden strings.
- **Regression:** full scan-runner, orchestrator, and contracts suites; ruff; typecheck.
- **Manual verification:** inspect findings and SARIF/Markdown/PDF exports for hash/path/line/token
  only. Confirm `UNKNOWN` exclusion and no `PASS` from missing evidence.
- **E2E:** only the original Playwright MCP flow with the user watching; no CLI fallback. No
  verdict language in any rendered output.
- No UI files change, so reduced-motion and keyboard-focus behaviour are unaffected.

## 10. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Broad tracker patterns over-fire | Canonical slugs, need-only role, existing signal caps; no direct verdicts |
| Upstream pattern drift | Dated pinned snapshot with attribution; no live upstream dependency |
| Confidence laundering | New signals enable absence eligibility only; never satisfy positive/`direct` rules |
| Version skew | Dual acceptance of `1.0.0` and `1.1.0` |
| License compliance | Pattern data only, Apache-2.0 attribution in notices file and module header |

## 11. Rollout and rollback

- One branch and one PR; no direct writes to `main`.
- No deploy, no gVisor change, no `infra/` change.
- Reuse `dpdpa_readiness_v2`; the new detectors are inert for legacy scoring.
- Rollback is reverting the PR; `inventory-1.0.0` reports remain readable throughout.

## 12. Approval record

- §1 scope/outcomes/provenance: approved.
- §2 detectors/evidence wiring/versioning: approved.
- §3 testing/verification/risks/rollout: approved.
- Next step after spec review: `writing-plans` skill to produce the implementation plan. No code is
  written until that plan is reviewed and approved.
