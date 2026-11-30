"""SDK/tracker-host detector. Emits canonical vendor slugs only."""

from __future__ import annotations

from pathlib import Path

from .bounded_pattern_scan import scan_bounded
from .consenti_patterns import DOMAIN_SUFFIXES, SDK_INIT_KEYS, combined_pattern
from .types import ModuleResult

_REGEX, _SLUGS = combined_pattern((*DOMAIN_SUFFIXES, *SDK_INIT_KEYS))


def scan_sdk_init(root: Path, deadline: float) -> ModuleResult:
    return scan_bounded(
        root,
        deadline,
        key="sdk_init_scan",
        kind="symbol",
        regex=_REGEX,
        slugs=_SLUGS,
        prefix="sdk_init",
    )
