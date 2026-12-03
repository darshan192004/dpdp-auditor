"""Shared bounded scan over one compiled pattern table."""

from __future__ import annotations

import re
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
    regex: re.Pattern[str],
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
