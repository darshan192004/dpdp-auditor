"""Schema and field-name detector. Emits tokens, never matched source text."""

from __future__ import annotations

import re
import time
from pathlib import Path
from typing import Any, Final

from .paths import iter_doc_files, iter_files, read_lines
from .types import MAX_SIGNALS_PER_MODULE, ModuleResult, make_signal

FIELD_TOKENS: Final[tuple[str, ...]] = (
    "email",
    "phone",
    "full_name",
    "address",
    "date_of_birth",
    "aadhaar",
)
_FIELD_RE: Final = re.compile(r"\b(" + "|".join(FIELD_TOKENS) + r")\b", re.IGNORECASE)
_AUDIT_RE: Final = re.compile(r"\baudit_log\b", re.IGNORECASE)
_PASSWORD_RE: Final = re.compile(
    r"\b(?:password|credential)[-_ ]?policy\b|\bpassword[-_ ]?requirements\b",
    re.IGNORECASE,
)
_ERASE_RE: Final = re.compile(
    r"[\"'`]/[^\"'`\s]*(?:erase|erasure|delete-account|delete_account|forget-me"
    r"|right-to-erasure)[^\"'`\s]*"
    r"|\b(?:erase|erasure|deleteAccount|delete_account|deleteUserData|delete_user_data)\s*\(",
    re.IGNORECASE,
)
_DOCUMENTED_TOKENS: Final[tuple[tuple[re.Pattern[str], str, str], ...]] = (
    (_PASSWORD_RE, "config", "password_policy"),
    (_ERASE_RE, "route", "erase_endpoint"),
)


def scan_schema(root: Path, deadline: float) -> ModuleResult:
    """Collect bounded field, audit-log, and privacy-mechanism signals."""
    signals: list[dict[str, Any]] = []
    seen: set[tuple[str, int | None, str]] = set()
    for path, relative in iter_files(root):
        if time.monotonic() >= deadline:
            return ModuleResult("schema_scan", signals, "skipped")
        for number, line in enumerate(read_lines(path), start=1):
            for token in _FIELD_RE.findall(line):
                key = (relative, number, f"pii_field.{token.lower()}")
                if key in seen:
                    continue
                seen.add(key)
                signals.append(make_signal("schema_scan", "field", relative, number, key[2]))
            if _AUDIT_RE.search(line):
                key = (relative, number, "audit_log")
                if key not in seen:
                    seen.add(key)
                    signals.append(
                        make_signal("schema_scan", "config", relative, number, "audit_log")
                    )
            for pattern, kind, token in _DOCUMENTED_TOKENS:
                if not pattern.search(line):
                    continue
                key = (relative, number, token)
                if key in seen:
                    continue
                seen.add(key)
                signals.append(make_signal("schema_scan", kind, relative, number, token))
            if len(signals) >= MAX_SIGNALS_PER_MODULE:
                return ModuleResult("schema_scan", signals, "completed")
    for path, relative in iter_doc_files(root):
        if time.monotonic() >= deadline:
            return ModuleResult("schema_scan", signals, "skipped")
        for number, line in enumerate(read_lines(path), start=1):
            for pattern, kind, token in _DOCUMENTED_TOKENS:
                if not pattern.search(line):
                    continue
                key = (relative, number, token)
                if key in seen:
                    continue
                seen.add(key)
                signals.append(make_signal("schema_scan", kind, relative, number, token))
            if len(signals) >= MAX_SIGNALS_PER_MODULE:
                return ModuleResult("schema_scan", signals, "completed")
    return ModuleResult("schema_scan", signals, "completed")
