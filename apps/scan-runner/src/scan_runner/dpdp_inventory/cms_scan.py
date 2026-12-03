"""CMS personal-data plugin detector. Emits a canonical token only."""

from __future__ import annotations

import re
import time
from pathlib import Path
from typing import Any, Final

from .paths import iter_dependency_files, iter_files, read_lines
from .types import MAX_SIGNALS_PER_MODULE, ModuleResult, make_signal

_CMS_MARKERS: Final = re.compile(
    r"(?i)\b(?:wordpress|wp-content|wp-includes|drupal|joomla|ghost|crafcms|magento|shopify)\b"
)
_PII_PLUGINS: Final = re.compile(
    r"(?i)\b(?:contact-form-7|wpforms|gravityforms|gravity-forms|ninja-forms"
    r"|woocommerce|elementor|memberpress|mailchimp|hubspot|newsletter)\b"
)


def scan_cms(root: Path, deadline: float) -> ModuleResult:
    """Emit ``cms_pii_plugin`` when a CMS carries a personal-data plugin marker."""
    signals: list[dict[str, Any]] = []
    plugin_hits: list[tuple[str, int]] = []
    cms_found = False

    for path, relative in (*iter_dependency_files(root), *iter_files(root)):
        if time.monotonic() >= deadline:
            return ModuleResult("cms_scan", signals, "skipped")
        for number, line in enumerate(read_lines(path), start=1):
            if _CMS_MARKERS.search(line) or _CMS_MARKERS.search(path.name):
                cms_found = True
            if _PII_PLUGINS.search(line) and (relative, number) not in plugin_hits:
                plugin_hits.append((relative, number))

    if cms_found:
        for relative, number in plugin_hits:
            signals.append(
                make_signal("cms_scan", "dependency", relative, number, "cms_pii_plugin", 1)
            )
            if len(signals) >= MAX_SIGNALS_PER_MODULE:
                break
    return ModuleResult("cms_scan", signals, "completed")
