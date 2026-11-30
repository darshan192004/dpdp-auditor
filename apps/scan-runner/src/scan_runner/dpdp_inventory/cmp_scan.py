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
        root,
        deadline,
        key="cmp_scan",
        kind="config",
        regex=_REGEX,
        slugs=_SLUGS,
        prefix="cmp",
    )
