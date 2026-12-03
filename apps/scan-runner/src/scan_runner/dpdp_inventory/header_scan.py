"""Security-header configuration detector. Emits fixed header tokens only."""

from __future__ import annotations

import re
import time
from pathlib import Path
from typing import Any, Final

from .paths import iter_config_files, iter_files, read_lines
from .types import MAX_SIGNALS_PER_MODULE, ModuleResult, make_signal

_HSTS: Final = re.compile(
    r"(?i)\b(?:strict[-_]transport[-_]security|hsts)\b[^\n]{0,100}"
    r"\b(?:max-age|includeSubDomains|preload|true)\b"
)
_HELMET: Final = re.compile(r"\bhelmet\s*\(", re.IGNORECASE)
_SESSION_SECURE: Final = re.compile(
    r"(?i)(?:\bsecure\s*:\s*true\b|\bhttpOnly\s*:\s*true\b|\bsameSite\s*:"
    r"|\bSESSION_COOKIE_SECURE\s*=\s*True\b|\bSECURE_PROXY_SSL_HEADER\b)"
)
_HEADER_TOKENS: Final[tuple[tuple[re.Pattern[str], str], ...]] = (
    (_HSTS, "strict-transport-security"),
    (_HELMET, "strict-transport-security"),
    (_SESSION_SECURE, "session_secure"),
)


def scan_headers(root: Path, deadline: float) -> ModuleResult:
    """Collect HSTS and session-protection configuration tokens."""
    signals: list[dict[str, Any]] = []
    seen: set[tuple[str, int | None, str]] = set()
    for path, relative in (*iter_files(root), *iter_config_files(root)):
        if time.monotonic() >= deadline:
            return ModuleResult("header_scan", signals, "skipped")
        for number, line in enumerate(read_lines(path), start=1):
            for pattern, token in _HEADER_TOKENS:
                if not pattern.search(line):
                    continue
                key = (relative, number, token)
                if key in seen:
                    continue
                seen.add(key)
                signals.append(make_signal("header_scan", "header", relative, number, token))
                if len(signals) >= MAX_SIGNALS_PER_MODULE:
                    return ModuleResult("header_scan", signals, "completed")
    return ModuleResult("header_scan", signals, "completed")
