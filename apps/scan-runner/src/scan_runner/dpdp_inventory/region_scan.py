"""India-region configuration detector. Emits a canonical region token only."""

from __future__ import annotations

import re
import time
from pathlib import Path
from typing import Any, Final

from .paths import iter_config_files, iter_files, read_lines
from .types import MAX_SIGNALS_PER_MODULE, ModuleResult, make_signal

INDIA_REGION: Final = re.compile(
    r"\b(ap-south-1|ap-south-2|asia-south1|asia-south2)\b", re.IGNORECASE
)


def scan_region(root: Path, deadline: float) -> ModuleResult:
    """Emit ``ap-south-1`` when a repository pins an India region."""
    signals: list[dict[str, Any]] = []
    seen_files: set[str] = set()
    for path, relative in (*iter_files(root), *iter_config_files(root)):
        if time.monotonic() >= deadline:
            return ModuleResult("region_scan", signals, "skipped")
        if relative in seen_files:
            continue
        for number, line in enumerate(read_lines(path), start=1):
            if INDIA_REGION.search(line):
                seen_files.add(relative)
                signals.append(make_signal("region_scan", "region", relative, number, "ap-south-1"))
                break
        if len(signals) >= MAX_SIGNALS_PER_MODULE:
            return ModuleResult("region_scan", signals, "completed")
    return ModuleResult("region_scan", signals, "completed")
