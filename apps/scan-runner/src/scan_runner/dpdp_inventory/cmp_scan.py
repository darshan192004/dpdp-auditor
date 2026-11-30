"""CMP/label detector. Emits canonical slugs; labels are never emitted."""

from __future__ import annotations

from pathlib import Path

from .bounded_pattern_scan import scan_bounded
from .consenti_patterns import (
    CMP_LABEL_SLUG,
    CMP_VENDOR_DOMAINS,
    CONSENT_LABELS,
    combined_pattern,
)
from .types import ModuleResult

_REGEX, _SLUGS = combined_pattern(
    (*((CMP_LABEL_SLUG, label) for label in CONSENT_LABELS), *CMP_VENDOR_DOMAINS)
)


def scan_cmp(root: Path, deadline: float) -> ModuleResult:
    return scan_bounded(
        root,
        deadline,
        key="cmp_scan",
        kind="config",
        regex=_REGEX,
        slugs=_SLUGS,
        prefix="cmp",
    )
