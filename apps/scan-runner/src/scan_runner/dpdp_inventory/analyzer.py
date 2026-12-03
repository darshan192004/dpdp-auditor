"""Deadline-aware orchestration for the bounded inventory detectors."""

from __future__ import annotations

import re
import time
from collections.abc import Callable
from pathlib import Path, PurePosixPath
from typing import Any, Final

from .artefact_scan import scan_artefacts
from .cmp_scan import scan_cmp
from .cms_scan import scan_cms
from .cookie_scan import scan_cookie
from .dep_scan import scan_dependencies
from .form_scan import scan_form
from .header_scan import scan_headers
from .mechanism_scan import scan_mechanisms
from .pii_literal_scan import scan_pii_literals
from .region_scan import scan_region
from .schema_scan import scan_schema
from .sdk_init_scan import scan_sdk_init
from .types import DETECTOR_STATUSES, MODULE_KEYS, ModuleResult, utc_now

INVENTORY_VERSION = "inventory-1.1.0"
_SIGNAL_FIELDS: Final = frozenset({"detector", "kind", "path", "line", "token", "count"})
_SIGNAL_KINDS: Final = frozenset(
    {
        "file",
        "symbol",
        "field",
        "route",
        "dependency",
        "config",
        "artefact",
        "region",
        "cookie",
        "header",
    }
)
_TOKEN_PATTERN: Final = re.compile(r"^[A-Za-z0-9_.:/-]{1,120}$")
_MAX_LINE: Final = 100_000
_MAX_COUNT: Final = 100_000
_DETECTORS: tuple[tuple[str, Callable[[Path, float], ModuleResult]], ...] = (
    ("schema_scan", scan_schema),
    ("form_scan", scan_form),
    ("mechanism_scan", scan_mechanisms),
    ("artefact_scan", scan_artefacts),
    ("dep_scan", scan_dependencies),
    ("sdk_init_scan", scan_sdk_init),
    ("region_scan", scan_region),
    ("pii_literal_scan", scan_pii_literals),
    ("cookie_scan", scan_cookie),
    ("cmp_scan", scan_cmp),
    ("header_scan", scan_headers),
    ("cms_scan", scan_cms),
)


def _signal_key(signal: dict[str, Any]) -> tuple[str, int, str]:
    return (str(signal["path"]), int(signal["line"] or 0), str(signal["token"]))


def verify_signal(root: Path, detector: str, signal: dict[str, Any]) -> bool:
    """Re-check a cited signal so every stored path/line can be opened by a reviewer.

    Signals that fail verification are dropped by the analyzer and their detector
    is reported as ``failed``, so missing evidence can never read as a pass.
    """
    if set(signal) - _SIGNAL_FIELDS:
        return False
    if signal.get("detector") != detector:
        return False
    kind = signal.get("kind")
    token = signal.get("token")
    path = signal.get("path")
    line = signal.get("line")
    count = signal.get("count")
    if not isinstance(kind, str) or kind not in _SIGNAL_KINDS:
        return False
    if not isinstance(token, str) or _TOKEN_PATTERN.fullmatch(token) is None:
        return False
    if not isinstance(path, str) or not 1 <= len(path) <= 240:
        return False
    pure = PurePosixPath(path)
    if pure.is_absolute() or ".." in pure.parts or "\\" in path:
        return False
    if line is not None and (
        isinstance(line, bool) or not isinstance(line, int) or not 1 <= line <= _MAX_LINE
    ):
        return False
    if count is not None and (
        isinstance(count, bool) or not isinstance(count, int) or not 0 <= count <= _MAX_COUNT
    ):
        return False
    try:
        resolved_root = root.resolve()
        resolved = (resolved_root / pure).resolve()
    except OSError:
        return False
    if not resolved.is_file():
        return False
    try:
        resolved.relative_to(resolved_root)
    except ValueError:
        return False
    return True


def analyze_repo(root: Path, *, deadline_s: int = 120) -> dict[str, Any]:
    """Run all inventory modules inside one deadline and emit bounded facts."""
    deadline = time.monotonic() + max(1, deadline_s)
    facts: list[dict[str, Any]] = []
    detector_statuses: dict[str, str] = {}
    all_signals: list[dict[str, Any]] = []

    for expected_key, detector in _DETECTORS:
        if time.monotonic() >= deadline:
            result = ModuleResult(expected_key, [], "skipped")
        else:
            try:
                result = detector(root, deadline)
            except Exception:
                result = ModuleResult(expected_key, [], "failed")
        if result.key not in MODULE_KEYS or result.status not in DETECTOR_STATUSES:
            result = ModuleResult(expected_key, [], "failed")
        signals = sorted(result.signals, key=_signal_key)
        verified = [signal for signal in signals if verify_signal(root, result.key, signal)]
        if len(verified) != len(signals):
            # Never let a detector that cited an unopenable path feed absence logic.
            result = ModuleResult(result.key, [], "failed")
            signals = []
        detector_statuses[result.key] = result.status
        facts.append({"key": result.key, "signals": signals, "detectedAt": utc_now()})
        all_signals.extend(signals)

    return {
        "inventoryVersion": INVENTORY_VERSION,
        "facts": facts,
        "signals": sorted(all_signals, key=_signal_key),
        "detectorStatuses": detector_statuses,
    }
