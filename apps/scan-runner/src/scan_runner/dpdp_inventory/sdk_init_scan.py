"""SDK/tracker-host detector. Emits canonical vendor slugs only."""

from __future__ import annotations

import re
import time
from pathlib import Path
from typing import Final

from .consenti_patterns import DOMAIN_SUFFIXES, SDK_INIT_KEYS, combined_pattern
from .paths import iter_files, read_lines
from .types import MAX_SIGNALS_PER_MODULE, ModuleResult, make_signal

_REGEX, _SLUGS = combined_pattern((*DOMAIN_SUFFIXES, *SDK_INIT_KEYS))
_PURPOSE_RE: Final = re.compile(
    r"\b(purpose|consent|disclosure|opt[-_]?in|lawful[-_]basis)\b",
    re.IGNORECASE,
)


def scan_sdk_init(root: Path, deadline: float) -> ModuleResult:
    """Collect SDK init slugs and a purpose/consent declaration when colocated."""
    signals: list[dict[str, object]] = []
    seen: set[tuple[str, int | None, str]] = set()
    for path, relative in iter_files(root):
        if time.monotonic() >= deadline:
            return ModuleResult("sdk_init_scan", signals, "skipped")
        lines = read_lines(path)
        for index, line in enumerate(lines):
            if not _REGEX.search(line):
                continue
            number = index + 1
            for match in _REGEX.finditer(line):
                if match.lastgroup is None:
                    continue
                slug = _SLUGS[int(match.lastgroup[1:])]
                token = f"sdk_init.{slug}"
                key = (relative, number, token)
                if key in seen:
                    continue
                seen.add(key)
                signals.append(make_signal("sdk_init_scan", "symbol", relative, number, token))
                if len(signals) >= MAX_SIGNALS_PER_MODULE:
                    return ModuleResult("sdk_init_scan", signals, "completed")
            window = " ".join(lines[max(0, index - 2) : index + 1])
            if _PURPOSE_RE.search(window):
                key = (relative, number, "sdk_purpose")
                if key not in seen:
                    seen.add(key)
                    signals.append(
                        make_signal("sdk_init_scan", "symbol", relative, number, "sdk_purpose")
                    )
                    if len(signals) >= MAX_SIGNALS_PER_MODULE:
                        return ModuleResult("sdk_init_scan", signals, "completed")
    return ModuleResult("sdk_init_scan", signals, "completed")
