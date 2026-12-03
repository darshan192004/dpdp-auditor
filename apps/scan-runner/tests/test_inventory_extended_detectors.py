"""Offline tests for the web-surface inventory detectors."""

from __future__ import annotations

import json
import time
from pathlib import Path

from scan_runner.dpdp_inventory.analyzer import analyze_repo
from scan_runner.dpdp_inventory.cms_scan import scan_cms
from scan_runner.dpdp_inventory.dep_scan import scan_dependencies
from scan_runner.dpdp_inventory.header_scan import scan_headers
from scan_runner.dpdp_inventory.pii_literal_scan import scan_pii_literals
from scan_runner.dpdp_inventory.region_scan import scan_region

CANARY = "CANARY_EXTENDED_DETECTOR_NEVER_EMIT"


def _deadline() -> float:
    return time.monotonic() + 60


def _tokens(result: object) -> set[str]:
    return {signal["token"] for signal in result.signals}  # type: ignore[attr-defined]


def test_dependency_scan_emits_categories_and_unpinned_risk(tmp_path: Path) -> None:
    (tmp_path / "package.json").write_text(
        json.dumps(
            {
                "dependencies": {
                    "express": "4.18.2",
                    "mixpanel": "*",
                    "pg": "^8.11.0",
                }
            }
        ),
        encoding="utf-8",
    )
    (tmp_path / "server.js").write_text(f"// {CANARY}\napp.use(helmet());\n", encoding="utf-8")

    result = scan_dependencies(tmp_path, _deadline())

    assert result.status == "completed"
    assert {
        "dependency.web",
        "dependency.datastore",
        "vulnerable_dependency",
        "ecosystem_pattern",
    } <= _tokens(result)
    rendered = json.dumps(result.signals, sort_keys=True)
    assert "mixpanel" not in rendered
    assert "4.18.2" not in rendered
    assert CANARY not in rendered


def test_dependency_scan_ignores_pinned_risk_dependency(tmp_path: Path) -> None:
    (tmp_path / "package.json").write_text(
        json.dumps({"dependencies": {"mixpanel": "0.17.0"}}), encoding="utf-8"
    )

    result = scan_dependencies(tmp_path, _deadline())

    assert "vulnerable_dependency" not in _tokens(result)


def test_region_scan_emits_canonical_india_region(tmp_path: Path) -> None:
    (tmp_path / "main.tf").write_text(
        'provider "aws" {\n  region = "ap-south-1"\n}\n', encoding="utf-8"
    )

    result = scan_region(tmp_path, _deadline())

    assert result.status == "completed"
    assert _tokens(result) == {"ap-south-1"}
    assert result.signals[0]["kind"] == "region"


def test_region_scan_ignores_non_india_region(tmp_path: Path) -> None:
    (tmp_path / "main.tf").write_text(
        'provider "aws" {\n  region = "us-east-1"\n}\n', encoding="utf-8"
    )

    assert scan_region(tmp_path, _deadline()).signals == []


def test_pii_literal_scan_never_emits_matched_value(tmp_path: Path) -> None:
    (tmp_path / "seed.py").write_text(
        f"# {CANARY}\ncontact = 'asha.rao@realcorp.in'\n",
        encoding="utf-8",
    )

    result = scan_pii_literals(tmp_path, _deadline())

    assert _tokens(result) == {"pii_literal"}
    rendered = json.dumps(result.signals, sort_keys=True)
    assert "asha.rao@realcorp.in" not in rendered
    assert CANARY not in rendered


def test_pii_literal_scan_skips_documentation_placeholders(tmp_path: Path) -> None:
    (tmp_path / "seed.py").write_text("contact = 'user@example.com'\n", encoding="utf-8")

    assert scan_pii_literals(tmp_path, _deadline()).signals == []


def test_header_scan_emits_hsts_and_session_tokens(tmp_path: Path) -> None:
    (tmp_path / "server.js").write_text(
        "app.use(helmet());\nres.cookie('sid', token, { secure: true, httpOnly: true });\n",
        encoding="utf-8",
    )

    result = scan_headers(tmp_path, _deadline())

    assert {"strict-transport-security", "session_secure"} <= _tokens(result)


def test_cms_scan_requires_a_cms_before_flagging_plugins(tmp_path: Path) -> None:
    (tmp_path / "plugin.php").write_text("contact-form-7\n", encoding="utf-8")

    assert scan_cms(tmp_path, _deadline()).signals == []

    (tmp_path / "wp-config.php").write_text("wp-content\n", encoding="utf-8")
    assert _tokens(scan_cms(tmp_path, _deadline())) == {"cms_pii_plugin"}


def test_analyzer_runs_all_declared_inventory_detectors(tmp_path: Path) -> None:
    (tmp_path / "app.py").write_text("value = None\n", encoding="utf-8")

    report = analyze_repo(tmp_path, deadline_s=60)

    assert set(report["detectorStatuses"]) == {
        "schema_scan",
        "form_scan",
        "mechanism_scan",
        "artefact_scan",
        "dep_scan",
        "sdk_init_scan",
        "region_scan",
        "pii_literal_scan",
        "cookie_scan",
        "cmp_scan",
        "header_scan",
        "cms_scan",
    }
    assert {fact["key"] for fact in report["facts"]} == set(report["detectorStatuses"])
