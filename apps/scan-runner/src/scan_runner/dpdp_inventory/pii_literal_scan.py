"""Personal-data literal detector. Emits a canonical token, never the value."""

from __future__ import annotations

import re
import time
from pathlib import Path
from typing import Any, Final

from .paths import iter_files, read_lines
from .types import MAX_SIGNALS_PER_MODULE, ModuleResult, make_signal

_EMAIL: Final = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE: Final = re.compile(r"(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)")
_AADHAAR: Final = re.compile(r"(?<!\d)\d{4}\s?\d{4}\s?\d{4}(?!\d)")
_PAN: Final = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")
_PLACEHOLDER_DOMAINS: Final = re.compile(
    r"@(?:example\.(?:com|org|net)|test\.(?:com|org)|localhost|invalid|localhost\.local)$",
    re.IGNORECASE,
)
_LITERAL_PATTERNS: Final[tuple[re.Pattern[str], ...]] = (_EMAIL, _PHONE, _AADHAAR, _PAN)


def _is_placeholder(value: str) -> bool:
    return bool(_PLACEHOLDER_DOMAINS.search(value))


def scan_pii_literals(root: Path, deadline: float) -> ModuleResult:
    """Emit ``pii_literal`` once per file that contains a personal-data literal."""
    signals: list[dict[str, Any]] = []
    seen_files: set[str] = set()
    for path, relative in iter_files(root):
        if time.monotonic() >= deadline:
            return ModuleResult("pii_literal_scan", signals, "skipped")
        for number, line in enumerate(read_lines(path), start=1):
            matched = False
            for pattern in _LITERAL_PATTERNS:
                for value in pattern.findall(line):
                    if _is_placeholder(value):
                        continue
                    matched = True
                    break
                if matched:
                    break
            if not matched:
                continue
            if relative in seen_files:
                break
            seen_files.add(relative)
            signals.append(
                make_signal("pii_literal_scan", "field", relative, number, "pii_literal", 1)
            )
            break
        if len(signals) >= MAX_SIGNALS_PER_MODULE:
            return ModuleResult("pii_literal_scan", signals, "completed")
    return ModuleResult("pii_literal_scan", signals, "completed")
