"""Dependency-manifest and framework-safeguard detector.

Emits canonical category tokens and fixed risk tokens only; dependency names,
versions, and matched source text never leave this module.
"""

from __future__ import annotations

import json
import re
import time
from pathlib import Path
from typing import Any, Final

from .paths import iter_dependency_files, iter_files, read_lines
from .types import MAX_SIGNALS_PER_MODULE, ModuleResult, make_signal

WEB_DEPENDENCIES: Final[frozenset[str]] = frozenset(
    {
        "express",
        "next",
        "nuxt",
        "react",
        "react-dom",
        "vue",
        "angular",
        "svelte",
        "django",
        "flask",
        "fastapi",
        "rails",
        "sinatra",
        "laravel/framework",
        "spring-boot",
        "wordpress",
        "drupal",
        "joomla",
        "ghost",
    }
)
DATASTORE_DEPENDENCIES: Final[frozenset[str]] = frozenset(
    {
        "pg",
        "mysql",
        "mysql2",
        "mongodb",
        "mongoose",
        "redis",
        "ioredis",
        "prisma",
        "@prisma/client",
        "sequelize",
        "typeorm",
        "drizzle-orm",
        "knex",
        "aws-sdk",
        "@aws-sdk/client-dynamodb",
        "@aws-sdk/client-s3",
        "firebase",
        "firebase-admin",
        "@supabase/supabase-js",
        "psycopg2",
        "psycopg2-binary",
        "pymongo",
        "sqlalchemy",
        "django.db",
    }
)
RISKY_DEPENDENCIES: Final[frozenset[str]] = frozenset(
    {
        "google-analytics",
        "react-ga",
        "mixpanel",
        "segment",
        "amplitude",
        "hotjar",
        "fullstory",
        "facebook-sdk",
        "passport",
        "jsonwebtoken",
        "bcrypt",
        "axios",
        "request",
        "lodash",
    }
)
UNPINNED_VERSION: Final = re.compile(r"^\s*(?:\*|latest|>=?\s*0(?:\.0)*|<\s*\S+|>\s*\S*|x|X)\s*$")
_JSON_MANIFESTS: Final[frozenset[str]] = frozenset({"package.json", "composer.json"})
_TEXT_DEPENDENCY: Final = re.compile(
    r"^\s*['\"]?([A-Za-z0-9_.@/-]{1,80})['\"]?\s*(?:==|>=|<=|~=|~|\^|=|:)?\s*['\"]?([^\s'\";,#]{0,40})",
)
_SAFEGUARDS: Final[tuple[tuple[re.Pattern[str], str], ...]] = (
    (re.compile(r"\bhelmet\s*\(", re.IGNORECASE), "helmet"),
    (re.compile(r"\bSecurityMiddleware\b"), "django_security"),
    (re.compile(r"\bcsrf(?:Token|Protect)?\s*\(", re.IGNORECASE), "csrf"),
    (re.compile(r"\bcontent-security-policy\b", re.IGNORECASE), "csp"),
)


def _dependency_pairs(path: Path, manifest_name: str) -> list[tuple[str, str]]:
    """Return ``(name, version)`` pairs from one manifest, never raw content."""
    if manifest_name in _JSON_MANIFESTS:
        try:
            document = json.loads(path.read_text(encoding="utf-8", errors="ignore"))
        except (OSError, ValueError):
            return []
        if not isinstance(document, dict):
            return []
        pairs: list[tuple[str, str]] = []
        for key in ("dependencies", "devDependencies", "peerDependencies", "require"):
            section = document.get(key)
            if not isinstance(section, dict):
                continue
            for name, version in section.items():
                if isinstance(name, str) and isinstance(version, str):
                    pairs.append((name.lower(), version))
                elif isinstance(name, str):
                    pairs.append((name.lower(), ""))
        return pairs

    pairs = []
    for line in read_lines(path):
        match = _TEXT_DEPENDENCY.match(line)
        if match is None:
            continue
        pairs.append((match.group(1).lower(), match.group(2)))
    return pairs


def scan_dependencies(root: Path, deadline: float) -> ModuleResult:
    """Collect dependency categories, unpinned risk, and framework safeguards."""
    signals: list[dict[str, Any]] = []
    seen: set[tuple[str, int | None, str]] = set()
    categories: set[str] = set()
    category_anchor: dict[str, str] = {}

    def emit(kind: str, path: str, line: int | None, token: str, count: int | None = None) -> bool:
        key = (path, line, token)
        if key in seen:
            return True
        seen.add(key)
        signals.append(make_signal("dep_scan", kind, path, line, token, count))
        return len(signals) < MAX_SIGNALS_PER_MODULE

    for path, relative in iter_dependency_files(root):
        if time.monotonic() >= deadline:
            return ModuleResult("dep_scan", signals, "skipped")
        for name, version in _dependency_pairs(path, path.name.lower()):
            if name in WEB_DEPENDENCIES and "web" not in categories:
                categories.add("web")
                category_anchor["web"] = relative
            if name in DATASTORE_DEPENDENCIES and "datastore" not in categories:
                categories.add("datastore")
                category_anchor["datastore"] = relative
            if (
                name in RISKY_DEPENDENCIES
                and UNPINNED_VERSION.match(version or "*")
                and not emit("dependency", relative, None, "vulnerable_dependency", 1)
            ):
                return ModuleResult("dep_scan", signals, "completed")

    for category in sorted(categories):
        emit("dependency", category_anchor[category], None, f"dependency.{category}", 1)

    for path, relative in iter_files(root):
        if time.monotonic() >= deadline:
            return ModuleResult("dep_scan", signals, "skipped")
        for number, line in enumerate(read_lines(path), start=1):
            for pattern, _slug in _SAFEGUARDS:
                if pattern.search(line) and not emit(
                    "config", relative, number, "ecosystem_pattern", 1
                ):
                    return ModuleResult("dep_scan", signals, "completed")
    return ModuleResult("dep_scan", signals, "completed")
