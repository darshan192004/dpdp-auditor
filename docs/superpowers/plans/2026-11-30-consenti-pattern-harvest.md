# Consenti Pattern Harvest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add three bounded static inventory detectors (`sdk_init_scan`, `cookie_scan`, `cmp_scan`) driven by pinned consenti pattern data, and wire their tokens into the existing absence-gap mechanism without changing controls or weights.

**Architecture:** Pattern data is compiled once into combined regexes in a pinned Python module; three detectors emit canonical allowlisted tokens following the existing `schema_scan.py` shape; `inventory-evidence.ts` learns the new tokens as need signals and maps each prefix to the detector whose absence rule becomes eligible. Inventory reports move from `inventory-1.0.0` to `inventory-1.1.0`, with `1.0.0` still accepted at every gate.

**Tech Stack:** Python 3.11+, `pytest`, `ruff`; TypeScript, Zod, Vitest; pnpm workspace.

**Spec:** `docs/superpowers/specs/2026-11-30-consenti-pattern-harvest-design.md`

## Global Constraints

- Inventory versions accepted: `inventory-1.0.0` and `inventory-1.1.0`; new reports emit `inventory-1.1.0`.
- Emitted tokens must match `^[A-Za-z0-9_.:/-]{1,120}$` and must never contain matched source text, cookie values, inline script content, or file contents.
- Detector keys must be members of `dpdp_inventory.types.MODULE_KEYS` and `cli.py::_INVENTORY_KEYS`.
- Detector signal caps: `MAX_SIGNALS_PER_MODULE = 500`; deadline behaviour identical to `schema_scan`.
- Do not modify `packages/rule-packs/v2/controls.yaml`, `manifest.yaml`, scoring weights, or any `infra/` file.
- No consenti runtime dependency, no network access, no browser, no screenshots.
- No forbidden verdict strings in rendered output.
- Work on branch `feat/consenti-pattern-harvest`, created from `design/consenti-pattern-harvest` so the spec and plan travel with the code. No direct writes to `main`.
- Upstream pattern source: `https://github.com/santoshe61/consenti` at commit `afeded4c02fafcd08430631507fa153fdbd0aa15` (Apache-2.0, 2026-10-15).

---

### Task 1: Pinned pattern module and attribution

**Files:**
- Create: `apps/scan-runner/src/scan_runner/dpdp_inventory/consenti_patterns.py`
- Create: `THIRD_PARTY_NOTICES.md`
- Test: `apps/scan-runner/tests/test_consenti_patterns.py`

**Interfaces:**
- Consumes: nothing.
- Produces: `TRACKER_PATTERNS: tuple[tuple[str, str], ...]`, `DOMAIN_SUFFIXES: tuple[tuple[str, str], ...]`, `CONSENT_LABELS: tuple[str, ...]`, `combined_pattern(patterns) -> tuple[re.Pattern[str], tuple[str, ...]]`, `slugify(value: str) -> str`.

- [ ] **Step 1: Write the failing test**

```python
# apps/scan-runner/tests/test_consenti_patterns.py
from scan_runner.dpdp_inventory.consenti_patterns import (
    CONSENT_LABELS,
    DOMAIN_SUFFIXES,
    TRACKER_PATTERNS,
    combined_pattern,
    slugify,
)


def test_pinned_snapshot_shape():
    assert len(TRACKER_PATTERNS) == 142
    assert len(DOMAIN_SUFFIXES) == 103
    assert len(CONSENT_LABELS) > 100


def test_slugs_are_token_safe():
    for slug, _ in (*TRACKER_PATTERNS, *DOMAIN_SUFFIXES):
        assert slug == slugify(slug)
        assert 1 <= len(slug) <= 120


def test_combined_pattern_reports_the_matched_slug():
    pattern, slugs = combined_pattern((("ga", "_ga"), ("ga4", "_ga_*")))
    match = pattern.search("const key = '_ga';")
    assert match is not None
    assert slugs[int(match.lastgroup[1:])] == "ga"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/scan-runner && pytest tests/test_consenti_patterns.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'scan_runner.dpdp_inventory.consenti_patterns'`

- [ ] **Step 3: Generate the pinned pattern module**

Clone the pinned upstream read-only and generate the data file with this script (run from the repo root):

```bash
git clone --depth 1 https://github.com/santoshe61/consenti.git /tmp/consenti-pinned
git -C /tmp/consenti-pinned fetch --depth 1 origin afeded4c02fafcd08430631507fa153fdbd0aa15
git -C /tmp/consenti-pinned checkout afeded4c02fafcd08430631507fa153fdbd0aa15
python3 - <<'PY'
import re
from pathlib import Path

base = Path('/tmp/consenti-pinned')
tracker_src = (base / 'packages/utils/src/tracker-knowledge-base.ts').read_text()
domain_src = (base / 'apps/scanner/source-data/domains.ts').read_text()
label_src = (base / 'apps/scanner/src/button-labels.ts').read_text()

def slugify(value):
    return re.sub(r'_+', '_', re.sub(r'[^a-z0-9]+', '_', value.lower())).strip('_') or 'other'

def field(block, name):
    match = re.search(name + r":\s*(['\"])(.*?)\1", block)
    return match.group(2) if match else None

def parse_objects(src):
    out = []
    for block in re.findall(r'\{([^{}]*)\}', src):
        name = field(block, 'pattern')
        suffix = field(block, 'domainSuffix')
        label = field(block, 'vendor') or field(block, 'category')
        if not label:
            continue
        if name:
            out.append((slugify(label), name))
        elif suffix:
            out.append((slugify(label), suffix))
    return out

trackers = parse_objects(tracker_src)
domains = parse_objects(domain_src)
labels = sorted({
    value.lower()
    for array in re.findall(r'=\s*\[(.*?)\]', label_src, re.S)
    for value in re.findall(r"'([^']+)'", array)
    if value.strip()
})

body = '''"""Pinned static patterns adapted from consenti (Apache-2.0).

Source: https://github.com/santoshe61/consenti
Commit: afeded4c02fafcd08430631507fa153fdbd0aa15 (2026-10-15)
See THIRD_PARTY_NOTICES.md. Patterns only; no upstream code is copied.
"""

from __future__ import annotations

import re
from typing import Final

TRACKER_PATTERNS: Final[tuple[tuple[str, str], ...]] = __TRACKERS__
DOMAIN_SUFFIXES: Final[tuple[tuple[str, str], ...]] = __DOMAINS__
CONSENT_LABELS: Final[tuple[str, ...]] = __LABELS__


def slugify(value: str) -> str:
    """Normalise a vendor/category name into a TOKEN_PATTERN-safe slug."""
    slug = re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", value.lower())).strip("_")
    return slug or "other"


def _glob_to_regex(value: str) -> str:
    """Treat upstream ``*`` globs as wildcards, escaping every other character."""
    return re.escape(value).replace(r"\\*", ".*")


def combined_pattern(
    patterns: tuple[tuple[str, str], ...],
) -> tuple[re.Pattern[str], tuple[str, ...]]:
    """Compile a pinned pattern table once; named groups map back to slugs."""
    slugs: list[str] = []
    parts: list[str] = []
    for index, (slug, value) in enumerate(patterns):
        slugs.append(slug)
        parts.append(f"(?P<p{index}>{_glob_to_regex(value)})")
    return re.compile("|".join(parts), re.IGNORECASE), tuple(slugs)
'''.replace('__TRACKERS__', repr(tuple(trackers))) \
   .replace('__DOMAINS__', repr(tuple(domains))) \
   .replace('__LABELS__', repr(tuple(labels)))

out = Path('apps/scan-runner/src/scan_runner/dpdp_inventory/consenti_patterns.py')
out.write_text(body)
print(f'wrote {out}: {len(trackers)} trackers, {len(domains)} domains, {len(labels)} labels')
PY
```

If the generator prints counts other than `142 trackers, 103 domains`, stop and inspect the upstream parsing before continuing — do not relax the test.

Write `THIRD_PARTY_NOTICES.md`:

```markdown
# Third-party notices

## consenti

- Upstream: https://github.com/santoshe61/consenti
- Commit: afeded4c02fafcd08430631507fa153fdbd0aa15 (2026-10-15)
- License: Apache License 2.0 (see https://www.apache.org/licenses/LICENSE-2.0)
- Use: tracker name patterns, domain suffixes, and consent-action label strings were adapted into
  `apps/scan-runner/src/scan_runner/dpdp_inventory/consenti_patterns.py`. No upstream implementation
  code is included. Upstream publishes no NOTICE file.
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/scan-runner && pytest tests/test_consenti_patterns.py -v`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add apps/scan-runner/src/scan_runner/dpdp_inventory/consenti_patterns.py \
        apps/scan-runner/tests/test_consenti_patterns.py THIRD_PARTY_NOTICES.md
git commit -m "feat(scan-runner): pin consenti static patterns with attribution"
```

---

### Task 2: Three detectors and registry registration

**Files:**
- Create: `apps/scan-runner/src/scan_runner/dpdp_inventory/sdk_init_scan.py`
- Create: `apps/scan-runner/src/scan_runner/dpdp_inventory/cookie_scan.py`
- Create: `apps/scan-runner/src/scan_runner/dpdp_inventory/cmp_scan.py`
- Modify: `apps/scan-runner/src/scan_runner/dpdp_inventory/types.py:9-14`
- Modify: `apps/scan-runner/src/scan_runner/dpdp_inventory/analyzer.py:16-22`
- Test: `apps/scan-runner/tests/test_consenti_detectors.py`

**Interfaces:**
- Consumes: `combined_pattern`, `TRACKER_PATTERNS`, `DOMAIN_SUFFIXES`, `CONSENT_LABELS` from Task 1; `iter_files`, `read_lines` from `paths.py`; `ModuleResult`, `make_signal`, `MAX_SIGNALS_PER_MODULE` from `types.py`.
- Produces: `scan_sdk_init(root: Path, deadline: float) -> ModuleResult`, `scan_cookie(root: Path, deadline: float) -> ModuleResult`, `scan_cmp(root: Path, deadline: float) -> ModuleResult`.

- [ ] **Step 1: Write the failing test**

```python
# apps/scan-runner/tests/test_consenti_detectors.py
from pathlib import Path

from scan_runner.dpdp_inventory.analyzer import INVENTORY_VERSION, analyze_repo
from scan_runner.dpdp_inventory.cmp_scan import scan_cmp
from scan_runner.dpdp_inventory.cookie_scan import scan_cookie
from scan_runner.dpdp_inventory.sdk_init_scan import scan_sdk_init


def _repo(tmp_path: Path) -> Path:
    (tmp_path / "app.js").write_text(
        "const id = '_ga';\n"
        "gtag('config', 'G-TEST');\n"
        "document.querySelector('.cookie-banner');\n",
        encoding="utf-8",
    )
    return tmp_path


def test_detectors_emit_canonical_tokens_without_values(tmp_path):
    root = _repo(tmp_path)
    results = (
        scan_cookie(root, float("inf")),
        scan_sdk_init(root, float("inf")),
        scan_cmp(root, float("inf")),
    )
    assert [result.key for result in results] == [
        "cookie_scan",
        "sdk_init_scan",
        "cmp_scan",
    ]
    for result in results:
        assert result.status == "completed"
        for signal in result.signals:
            assert set(signal) <= {"detector", "kind", "path", "line", "token", "count"}
            assert "_ga" not in signal["token"]
            assert signal["path"] == "app.js"


def test_analyzer_registers_all_three_detectors(tmp_path):
    report = analyze_repo(_repo(tmp_path), deadline_s=60)
    assert INVENTORY_VERSION == "inventory-1.1.0"
    keys = {fact["key"] for fact in report["facts"]}
    assert {"cookie_scan", "sdk_init_scan", "cmp_scan"} <= keys
    assert report["detectorStatuses"]["cookie_scan"] == "completed"


def test_detector_skips_after_deadline(tmp_path):
    assert scan_cookie(_repo(tmp_path), 0.0).status == "skipped"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/scan-runner && pytest tests/test_consenti_detectors.py -v`
Expected: FAIL with `ModuleNotFoundError` for `cmp_scan`

- [ ] **Step 3: Implement the shared scan helper and three detectors**

```python
# apps/scan-runner/src/scan_runner/dpdp_inventory/bounded_pattern_scan.py
"""Shared bounded scan over one compiled pattern table."""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any

from .paths import iter_files, read_lines
from .types import MAX_SIGNALS_PER_MODULE, ModuleResult, make_signal


def scan_bounded(
    root: Path,
    deadline: float,
    *,
    key: str,
    kind: str,
    regex: Any,
    slugs: tuple[str, ...],
    prefix: str,
) -> ModuleResult:
    """Emit one canonical token per matched line, capped and deadline-aware."""
    signals: list[dict[str, Any]] = []
    seen: set[tuple[str, int, str]] = set()
    for path, relative in iter_files(root):
        if time.monotonic() >= deadline:
            return ModuleResult(key, signals, "skipped")
        for number, line in enumerate(read_lines(path), start=1):
            match = regex.search(line)
            if match is None or match.lastgroup is None:
                continue
            slug = slugs[int(match.lastgroup[1:])]
            token = f"{prefix}.{slug}"
            identity = (relative, number, token)
            if identity in seen:
                continue
            seen.add(identity)
            signals.append(make_signal(key, kind, relative, number, token))
            if len(signals) >= MAX_SIGNALS_PER_MODULE:
                return ModuleResult(key, signals, "completed")
    return ModuleResult(key, signals, "completed")
```

```python
# apps/scan-runner/src/scan_runner/dpdp_inventory/cookie_scan.py
"""Tracker cookie/storage-name detector. Emits tokens, never matched values."""

from __future__ import annotations

from pathlib import Path

from .bounded_pattern_scan import scan_bounded
from .consenti_patterns import TRACKER_PATTERNS, combined_pattern
from .types import ModuleResult

_REGEX, _SLUGS = combined_pattern(TRACKER_PATTERNS)


def scan_cookie(root: Path, deadline: float) -> ModuleResult:
    return scan_bounded(
        root, deadline,
        key="cookie_scan", kind="field",
        regex=_REGEX, slugs=_SLUGS, prefix="cookie",
    )
```

```python
# apps/scan-runner/src/scan_runner/dpdp_inventory/sdk_init_scan.py
"""SDK/tracker-host detector. Emits canonical vendor slugs only."""

from __future__ import annotations

from pathlib import Path

from .bounded_pattern_scan import scan_bounded
from .consenti_patterns import DOMAIN_SUFFIXES, combined_pattern
from .types import ModuleResult

_REGEX, _SLUGS = combined_pattern(DOMAIN_SUFFIXES)


def scan_sdk_init(root: Path, deadline: float) -> ModuleResult:
    return scan_bounded(
        root, deadline,
        key="sdk_init_scan", kind="symbol",
        regex=_REGEX, slugs=_SLUGS, prefix="sdk_init",
    )
```

```python
# apps/scan-runner/src/scan_runner/dpdp_inventory/cmp_scan.py
"""CMP/label detector. Emits canonical slugs; labels are never emitted."""

from __future__ import annotations

from pathlib import Path

from .bounded_pattern_scan import scan_bounded
from .consenti_patterns import CONSENT_LABELS, combined_pattern
from .types import ModuleResult

_LABEL_PATTERNS = tuple(("consent_action", value) for value in CONSENT_LABELS)
_REGEX, _SLUGS = combined_pattern(_LABEL_PATTERNS)


def scan_cmp(root: Path, deadline: float) -> ModuleResult:
    return scan_bounded(
        root, deadline,
        key="cmp_scan", kind="config",
        regex=_REGEX, slugs=_SLUGS, prefix="cmp",
    )
```

- [ ] **Step 4: Register modules and bump the inventory version**

In `apps/scan-runner/src/scan_runner/dpdp_inventory/types.py`, replace `MODULE_KEYS` with:

```python
MODULE_KEYS: Final[tuple[str, ...]] = (
    "schema_scan",
    "form_scan",
    "mechanism_scan",
    "artefact_scan",
    "sdk_init_scan",
    "cookie_scan",
    "cmp_scan",
)
```

In `apps/scan-runner/src/scan_runner/dpdp_inventory/analyzer.py`, apply:

```python
from .cmp_scan import scan_cmp
from .cookie_scan import scan_cookie
from .sdk_init_scan import scan_sdk_init

INVENTORY_VERSION = "inventory-1.1.0"
_DETECTORS: tuple[tuple[str, Callable[[Path, float], ModuleResult]], ...] = (
    ("schema_scan", scan_schema),
    ("form_scan", scan_form),
    ("mechanism_scan", scan_mechanisms),
    ("artefact_scan", scan_artefacts),
    ("sdk_init_scan", scan_sdk_init),
    ("cookie_scan", scan_cookie),
    ("cmp_scan", scan_cmp),
)
```

Keep the existing import block for `scan_artefacts`, `scan_form`, `scan_mechanisms`, `scan_schema` and `time`.

- [ ] **Step 5: Run test to verify it passes**

Run: `cd apps/scan-runner && pytest tests/test_consenti_detectors.py -v`
Expected: PASS (3 tests)

- [ ] **Step 6: Commit**

```bash
git add apps/scan-runner/src/scan_runner/dpdp_inventory/bounded_pattern_scan.py \
        apps/scan-runner/src/scan_runner/dpdp_inventory/cookie_scan.py \
        apps/scan-runner/src/scan_runner/dpdp_inventory/sdk_init_scan.py \
        apps/scan-runner/src/scan_runner/dpdp_inventory/cmp_scan.py \
        apps/scan-runner/src/scan_runner/dpdp_inventory/types.py \
        apps/scan-runner/src/scan_runner/dpdp_inventory/analyzer.py \
        apps/scan-runner/tests/test_consenti_detectors.py
git commit -m "feat(scan-runner): register consenti-driven static detectors"
```

---

### Task 3: Runner callback accepts both inventory versions

**Files:**
- Modify: `apps/scan-runner/src/scan_runner/cli.py:155-171,206-247`
- Test: `apps/scan-runner/tests/test_consenti_callback_version.py`

**Interfaces:**
- Consumes: `sanitize_inventory(report: object) -> dict[str, object] | None` from `cli.py`.
- Produces: `sanitize_inventory` accepts `1.0.0` and `1.1.0` and echoes the input version.

- [ ] **Step 1: Write the failing test**

```python
# apps/scan-runner/tests/test_consenti_callback_version.py
from scan_runner.cli import sanitize_inventory


def _report(version: str) -> dict[str, object]:
    return {
        "inventoryVersion": version,
        "facts": [{
            "key": "cookie_scan",
            "detectedAt": "2026-11-30T00:00:00Z",
            "signals": [{
                "detector": "cookie_scan", "kind": "field",
                "path": "app.js", "line": 1, "token": "cookie.google_analytics",
            }],
        }],
        "detectorStatuses": {"cookie_scan": "completed"},
    }


def test_both_inventory_versions_are_sanitised():
    for version in ("inventory-1.0.0", "inventory-1.1.0"):
        result = sanitize_inventory(_report(version))
        assert result is not None
        assert result["inventoryVersion"] == version


def test_unknown_version_is_rejected():
    assert sanitize_inventory(_report("inventory-9.9.9")) is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/scan-runner && pytest tests/test_consenti_callback_version.py -v`
Expected: FAIL on the `1.1.0` case

- [ ] **Step 3: Update the version gate**

Replace `cli.py:210-211`:

```python
    if report.get("inventoryVersion") not in _INVENTORY_VERSIONS:
        return None
```

Add near `_INVENTORY_KEYS`:

```python
_INVENTORY_VERSIONS = frozenset({"inventory-1.0.0", "inventory-1.1.0"})
```

Replace `cli.py:243`:

```python
        "inventoryVersion": str(report["inventoryVersion"]),
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/scan-runner && pytest tests/test_consenti_callback_version.py -v`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add apps/scan-runner/src/scan_runner/cli.py \
        apps/scan-runner/tests/test_consenti_callback_version.py
git commit -m "feat(scan-runner): accept inventory 1.1.0 in callbacks"
```

---

### Task 4: Contracts and orchestrator accept both inventory versions

**Files:**
- Modify: `packages/contracts/src/pack-v2.ts:5-6`
- Modify: `packages/contracts/test/pack-v2.test.ts:110-115`
- Modify: `apps/orchestrator/src/modules/scans/scan.schemas.ts:1-7,143-148`
- Modify: `apps/orchestrator/src/modules/scoring/scan-scoring.service.ts:662`
- Test: `apps/orchestrator/test/inventory-versions.test.ts`

**Interfaces:**
- Consumes: `INVENTORY_V1_VERSION` from `@dpdpa/contracts`.
- Produces: `INVENTORY_V1_1_VERSION`, `INVENTORY_VERSIONS` from `@dpdpa/contracts`; `inventoryReportSchema` accepts both.

- [ ] **Step 1: Write the failing test**

```typescript
// apps/orchestrator/test/inventory-versions.test.ts
import { describe, expect, it } from 'vitest';
import { inventoryReportSchema } from '../src/modules/scans/scan.schemas.js';

const base = {
  facts: [],
  signals: [],
  detectorStatuses: { cookie_scan: 'completed' },
};

describe('inventory report versions', () => {
  it('accepts both supported versions', () => {
    for (const inventoryVersion of ['inventory-1.0.0', 'inventory-1.1.0']) {
      expect(inventoryReportSchema.safeParse({ ...base, inventoryVersion }).success).toBe(true);
    }
  });

  it('rejects an unknown version', () => {
    expect(inventoryReportSchema.safeParse({ ...base, inventoryVersion: 'inventory-9.9.9' }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @dpdpa/orchestrator exec vitest run test/inventory-versions.test.ts`
Expected: FAIL on `inventory-1.1.0`

- [ ] **Step 3: Add the contract constant**

In `packages/contracts/src/pack-v2.ts`, after `INVENTORY_V1_VERSION`, add:

```typescript
export const INVENTORY_V1_1_VERSION = 'inventory-1.1.0';
export const INVENTORY_VERSIONS = [INVENTORY_V1_VERSION, INVENTORY_V1_1_VERSION] as const;
```

In `packages/contracts/test/pack-v2.test.ts`, add next to the existing constant assertions:

```typescript
    expect(contracts.INVENTORY_V1_1_VERSION).toBe('inventory-1.1.0');
    expect(contracts.INVENTORY_VERSIONS).toEqual(['inventory-1.0.0', 'inventory-1.1.0']);
```

- [ ] **Step 4: Update the orchestrator gates**

In `apps/orchestrator/src/modules/scans/scan.schemas.ts`, replace the import line `INVENTORY_V1_VERSION,` with `INVENTORY_VERSIONS,` and replace:

```typescript
  inventoryVersion: z.literal(INVENTORY_V1_VERSION),
```

with:

```typescript
  inventoryVersion: z.enum(INVENTORY_VERSIONS),
```

In `apps/orchestrator/src/modules/scoring/scan-scoring.service.ts`, replace line 662 with:

```typescript
  if (
    report.inventoryVersion !== 'inventory-1.0.0' &&
    report.inventoryVersion !== 'inventory-1.1.0'
  ) return undefined;
```

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm --filter @dpdpa/orchestrator exec vitest run test/inventory-versions.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 6: Commit**

```bash
git add packages/contracts/src/pack-v2.ts packages/contracts/test/pack-v2.test.ts \
        apps/orchestrator/src/modules/scans/scan.schemas.ts \
        apps/orchestrator/src/modules/scoring/scan-scoring.service.ts \
        apps/orchestrator/test/inventory-versions.test.ts
git commit -m "feat: accept inventory 1.1.0 across contracts and orchestrator"
```

---

### Task 5: Need-signal evidence wiring

**Files:**
- Modify: `apps/orchestrator/src/modules/scoring/inventory-evidence.ts:36-77`
- Test: `apps/orchestrator/test/inventory-evidence.test.ts`

**Interfaces:**
- Consumes: `InventoryReportLike`, `InventoryRule`, `ControlEvidence` from existing modules.
- Produces: `inventoryEvidence(input)` with widened absence eligibility; no new evidence kinds.

- [ ] **Step 1: Write the failing tests**

Append to `apps/orchestrator/test/inventory-evidence.test.ts`, inside the existing `describe` block:

```typescript
  const needRules: InventoryRule[] = [
    {
      controlCode: 'DPDPA-6-SDK-01',
      detector: 'sdk_init_scan',
      token: 'sdk_purpose',
      mode: 'absence',
      confidence: 'inferred',
    },
    {
      controlCode: 'DPDPA-8.4-SESSION-01',
      detector: 'header_scan',
      token: 'session_secure',
      mode: 'absence',
      confidence: 'inferred',
    },
    {
      controlCode: 'DPDPA-6-CONSENTGATE-01',
      detector: 'form_scan',
      token: 'consent_gate',
      mode: 'absence',
      confidence: 'direct',
      pathHint: 'app.js',
    },
  ];

  function needReport(token: string, detector: string): InventoryReportLike {
    return {
      inventoryVersion: 'inventory-1.1.0',
      facts: [{ key: detector, signals: [], detectedAt: '2026-11-30T00:00:00Z' }],
      signals: [{
        detector, kind: 'config', path: 'app.js', line: 1, token,
      }],
      detectorStatuses: {
        sdk_init_scan: 'completed', header_scan: 'completed', form_scan: 'completed',
      },
    };
  }

  it('maps each new need prefix to only its eligible absence rule', () => {
    const cases: Array<[string, string, string]> = [
      ['sdk_init.google_analytics', 'sdk_init_scan', 'DPDPA-6-SDK-01'],
      ['cookie.google_analytics', 'cookie_scan', 'DPDPA-8.4-SESSION-01'],
      ['cmp.consent_action', 'cmp_scan', 'DPDPA-6-CONSENTGATE-01'],
    ];
    for (const [token, detector, controlCode] of cases) {
      const evidence = inventoryEvidence({
        report: needReport(token, detector),
        rules: needRules,
        detectorStatuses: {
          sdk_init_scan: 'completed', header_scan: 'completed', form_scan: 'completed',
        },
      });
      expect(evidence.map((item) => item.controlCode)).toEqual([controlCode]);
    }
  });

  it('does not let new need tokens satisfy a positive rule', () => {
    const evidence = inventoryEvidence({
      report: needReport('cmp.consent_action', 'cmp_scan'),
      rules, // the positive form_scan/consent_gate rule from the top of the file
      detectorStatuses: { schema_scan: 'completed', form_scan: 'completed' },
    });
    expect(evidence.some((item) => item.kind === 'positive')).toBe(false);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @dpdpa/orchestrator exec vitest run test/inventory-evidence.test.ts`
Expected: FAIL — the first new test sees `[]` instead of one finding

- [ ] **Step 3: Implement the need prefixes and need-scope map**

In `apps/orchestrator/src/modules/scoring/inventory-evidence.ts`, replace the version gate at line 38:

```typescript
  if (
    report === undefined ||
    (report.inventoryVersion !== 'inventory-1.0.0' &&
      report.inventoryVersion !== 'inventory-1.1.0')
  ) return [];
```

Add above `inventoryEvidence`:

```typescript
const NEED_SCOPE: Record<string, ReadonlySet<string>> = {
  'sdk_init.': new Set(['sdk_init_scan']),
  'cookie.': new Set(['header_scan']),
  'cmp.': new Set(['form_scan']),
};

function isNeedSignal(signal: InventorySignalLike): boolean {
  return (
    signal.token.startsWith('pii_field.') ||
    signal.token === 'consent_gate' ||
    signal.token === 'privacy_notice_link' ||
    Object.keys(NEED_SCOPE).some((prefix) => signal.token.startsWith(prefix))
  );
}

function eligibleDetectors(signals: readonly InventorySignalLike[]): Set<string> {
  const detectors = new Set<string>();
  for (const signal of signals) {
    if (!isNeedSignal(signal)) continue;
    detectors.add(signal.detector);
    for (const [prefix, scoped] of Object.entries(NEED_SCOPE)) {
      if (signal.token.startsWith(prefix)) {
        for (const detector of scoped) detectors.add(detector);
      }
    }
  }
  return detectors;
}
```

Replace lines 44-49 and 66-71 with:

```typescript
  const needSignals = signals.filter(isNeedSignal);
  const needDetectors = eligibleDetectors(signals);
```

```typescript
    const absenceRequired =
      needDetectors.has(rule.detector) ||
      (rule.detector === 'artefact_scan' && needSignals.length > 0);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @dpdpa/orchestrator exec vitest run test/inventory-evidence.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add apps/orchestrator/src/modules/scoring/inventory-evidence.ts \
        apps/orchestrator/test/inventory-evidence.test.ts
git commit -m "feat(scoring): add consenti need signals to inventory evidence"
```

---

### Task 6: Full verification and export check

**Files:** none (verification only).

**Interfaces:**
- Consumes: all tasks above.

- [ ] **Step 1: Run targeted suites**

```bash
cd apps/scan-runner && pytest tests/test_consenti_patterns.py tests/test_consenti_detectors.py tests/test_consenti_callback_version.py -v
pnpm --filter @dpdpa/contracts exec vitest run test/pack-v2.test.ts
pnpm --filter @dpdpa/orchestrator exec vitest run test/inventory-versions.test.ts test/inventory-evidence.test.ts
```

Expected: all PASS.

- [ ] **Step 2: Run full regression suites and lint**

```bash
cd apps/scan-runner && pytest -q && ruff check src tests
pnpm --filter @dpdpa/contracts test
pnpm --filter @dpdpa/orchestrator test
pnpm typecheck
```

Expected: all PASS. Note: two host-only pin-check failures are already known in this environment and are unrelated to these files; report them if they recur, do not "fix" them here.

- [ ] **Step 3: Inspect emitted data for privacy and copy constraints**

```bash
cd apps/scan-runner && python3 <<'PY'
from pathlib import Path
from tempfile import TemporaryDirectory
from scan_runner.dpdp_inventory.analyzer import analyze_repo

with TemporaryDirectory() as directory:
    root = Path(directory)
    (root / 'app.js').write_text("const id = '_ga';\n", encoding='utf-8')
    report = analyze_repo(root, deadline_s=60)

print(report['inventoryVersion'])
assert report['inventoryVersion'] == 'inventory-1.1.0'
for row in report['signals']:
    assert set(row) <= {'detector', 'kind', 'path', 'line', 'token', 'count'}
    assert len(row['token']) <= 120
print(len(report['signals']), 'signals checked')
PY
```

Expected: prints `inventory-1.1.0` and a signal count; no assertion failure.

- [ ] **Step 4: Confirm no forbidden strings in source changes**

```bash
git diff main..HEAD -- '*.py' '*.ts' '*.md' | grep -inE 'compliant|non-compliant|violation of the act|certified' || echo 'none'
```

Expected: `none` (code identifiers such as `violationRules` are not matched by these exact phrases).

- [ ] **Step 5: E2E boundary**

Do not start a new E2E run in this task. If an E2E check is requested, use only the original Playwright MCP flow with the user watching on `Improwised/jovVix` and `expressjs/express`; no CLI fallback, no verdict language, no new repositories.

- [ ] **Step 6: Commit verification record (only if files changed)**

No commit is expected for this task. If a fixture was added to make Step 3 runnable, commit it with:
`git commit -m "test: add inventory privacy fixture"`.

---

## Self-review notes

- Spec §1 (scope, provenance, attribution) → Tasks 1 and 6.
- Spec §2 (detectors, tokens, need wiring) → Tasks 2 and 5.
- Spec §2 (versioning) → Tasks 2, 3, 4, 6.
- Spec §3 (tests, verification, rollout) → Tasks 1–6, Global Constraints.
- No `controls.yaml`, scoring weight, infra, or deploy change appears in any task.
