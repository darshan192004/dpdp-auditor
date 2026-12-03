"""Every token referenced by a v2 inventory rule must be emitted by its detector.

A rule that points at a token no detector can emit either manufactures a gap
for absence mode or silently never fires for positive mode. This test keeps the
control catalogue and the detector vocabulary in sync.
"""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[3]
DETECTORS = ROOT / "apps/scan-runner/src/scan_runner/dpdp_inventory"
CONTROLS = ROOT / "packages/rule-packs/v2/controls.yaml"
MODES = ("violationRules", "absenceRules", "positiveRules")


def _inventory_rules() -> Iterator[tuple[str, str, str, str]]:
    controls = yaml.safe_load(CONTROLS.read_text(encoding="utf-8"))["controls"]
    for control in controls:
        for mode in MODES:
            for rule in control.get(mode) or []:
                token = rule.get("token") or (rule.get("provenance") or {}).get("token")
                if token is None:
                    continue
                yield control["code"], mode, rule["detector"], token


def test_every_referenced_token_is_emitted_by_its_detector() -> None:
    missing: list[tuple[str, str, str, str]] = []
    for code, mode, detector, token in _inventory_rules():
        source = (DETECTORS / f"{detector}.py").read_text(encoding="utf-8")
        if token not in source:
            missing.append((code, mode, detector, token))

    assert missing == []


def _tokens(result: object) -> set[str]:
    return {signal["token"] for signal in result.signals}  # type: ignore[attr-defined]


def test_artefact_scan_emits_every_documented_artefact_token(tmp_path: Path) -> None:
    from scan_runner.dpdp_inventory.artefact_scan import scan_artefacts
    from scan_runner.dpdp_inventory.types import ModuleResult

    for name in (
        "privacy-notice.md",
        "dsr-sop.md",
        "backup-policy.md",
        "processor-list.md",
        "breach-runbook.md",
        "breach-intimation.md",
        "retention-schedule.md",
        "privacy-contact.md",
        "grievance-mechanism.md",
    ):
        (tmp_path / name).write_text("placeholder\n", encoding="utf-8")

    result = scan_artefacts(tmp_path, 1e9)
    assert isinstance(result, ModuleResult)
    assert {
        "privacy_notice",
        "privacy_artefact",
        "dsr_sop",
        "backup_policy",
        "processor_list",
        "breach_runbook",
        "breach_intimation",
        "retention_schedule",
        "privacy_contact",
        "grievance_mechanism",
    } <= _tokens(result)


def test_schema_scan_emits_credential_and_erasure_tokens(tmp_path: Path) -> None:
    from scan_runner.dpdp_inventory.schema_scan import scan_schema

    (tmp_path / "policy.md").write_text(
        "Our password policy is reviewed yearly.\n", encoding="utf-8"
    )
    (tmp_path / "routes.js").write_text("app.post('/account/erase', handler);\n", encoding="utf-8")

    assert {"password_policy", "erase_endpoint"} <= _tokens(scan_schema(tmp_path, 1e9))


def test_form_and_mechanism_scan_emit_age_and_grievance_tokens(tmp_path: Path) -> None:
    from scan_runner.dpdp_inventory.form_scan import scan_form
    from scan_runner.dpdp_inventory.mechanism_scan import scan_mechanisms

    (tmp_path / "page.js").write_text("if (!ageGate()) return;\n", encoding="utf-8")
    (tmp_path / "support.js").write_text("openGrievanceForm();\n", encoding="utf-8")

    assert "age_gate" in _tokens(scan_form(tmp_path, 1e9))
    assert "grievance_form" in _tokens(scan_mechanisms(tmp_path, 1e9))


def test_sdk_init_scan_emits_purpose_only_when_colocated(tmp_path: Path) -> None:
    from scan_runner.dpdp_inventory.sdk_init_scan import scan_sdk_init

    (tmp_path / "analytics.js").write_text(
        "// purpose: analytics\ninitGoogleAnalytics('G-123');\n",
        encoding="utf-8",
    )
    assert "sdk_purpose" in _tokens(scan_sdk_init(tmp_path, 1e9))

    (tmp_path / "plain.js").write_text("initGoogleAnalytics('G-123');\n", encoding="utf-8")
    (tmp_path / "analytics.js").unlink()
    assert "sdk_purpose" not in _tokens(scan_sdk_init(tmp_path, 1e9))
