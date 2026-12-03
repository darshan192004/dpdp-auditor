"""Artefact-presence detector. Reads paths only, never artefact contents."""

from __future__ import annotations

import time
from pathlib import Path
from typing import Final

from .paths import iter_artefacts
from .types import ModuleResult, make_signal

# One file can satisfy more than one obligation (a privacy notice is also a
# privacy artefact). Absence rules only cite a gap when the expected token is
# missing, so the vocabulary must cover every referenced artefact token.
ARTEFACT_TOKENS: Final[dict[str, tuple[str, ...]]] = {
    "privacy-notice.md": ("privacy_notice", "privacy_artefact"),
    "privacy-policy.md": ("privacy_artefact",),
    "privacy.md": ("privacy_artefact",),
    "dsr-sop.md": ("dsr_sop",),
    "backup-policy.md": ("backup_policy",),
    "processor-list.md": ("processor_list",),
    "breach-runbook.md": ("breach_runbook",),
    "breach-response.md": ("breach_runbook",),
    "incident-response.md": ("breach_runbook",),
    "breach-intimation.md": ("breach_intimation",),
    "breach-notification.md": ("breach_intimation",),
    "retention-schedule.md": ("retention_schedule",),
    "retention-policy.md": ("retention_schedule",),
    "privacy-contact.md": ("privacy_contact",),
    "dpo-contact.md": ("privacy_contact",),
    "grievance.md": ("grievance_mechanism",),
    "grievance-mechanism.md": ("grievance_mechanism",),
    "grievance-redressal.md": ("grievance_mechanism",),
}


def scan_artefacts(root: Path, deadline: float) -> ModuleResult:
    """Collect bounded artefact tokens from repository paths."""
    signals: list[dict[str, object]] = []
    for path, relative in iter_artefacts(root):
        if time.monotonic() >= deadline:
            return ModuleResult("artefact_scan", signals, "skipped")
        tokens = ARTEFACT_TOKENS.get(path.name.lower())
        if tokens is None:
            continue
        for token in tokens:
            signals.append(make_signal("artefact_scan", "artefact", relative, None, token, 1))
    return ModuleResult("artefact_scan", signals, "completed")
