"""Tracker cookie/storage-name detector. Emits tokens, never matched values."""

from __future__ import annotations

from pathlib import Path

from .bounded_pattern_scan import scan_bounded
from .consenti_patterns import TRACKER_PATTERNS, combined_pattern
from .types import ModuleResult

_REGEX, _SLUGS = combined_pattern(TRACKER_PATTERNS)


def scan_cookie(root: Path, deadline: float) -> ModuleResult:
    return scan_bounded(
        root,
        deadline,
        key="cookie_scan",
        kind="field",
        regex=_REGEX,
        slugs=_SLUGS,
        prefix="cookie",
    )
