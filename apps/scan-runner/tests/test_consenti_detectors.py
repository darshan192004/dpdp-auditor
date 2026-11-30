from pathlib import Path

from scan_runner.dpdp_inventory.analyzer import INVENTORY_VERSION, analyze_repo
from scan_runner.dpdp_inventory.cmp_scan import scan_cmp
from scan_runner.dpdp_inventory.cookie_scan import scan_cookie
from scan_runner.dpdp_inventory.sdk_init_scan import scan_sdk_init


def _repo(tmp_path: Path) -> Path:
    (tmp_path / "app.js").write_text(
        "const id = '_ga';\n"
        "gtag('config', 'G-TEST');\n"
        "document.querySelector('.cookie-banner');\n",
        encoding="utf-8",
    )
    return tmp_path


def test_detectors_emit_canonical_tokens_without_values(tmp_path):
    root = _repo(tmp_path)
    results = (
        scan_cookie(root, float("inf")),
        scan_sdk_init(root, float("inf")),
        scan_cmp(root, float("inf")),
    )
    assert [result.key for result in results] == [
        "cookie_scan",
        "sdk_init_scan",
        "cmp_scan",
    ]
    for result in results:
        assert result.status == "completed"
        for signal in result.signals:
            assert set(signal) <= {"detector", "kind", "path", "line", "token", "count"}
            assert "_ga" not in signal["token"]
            assert signal["path"] == "app.js"


def test_analyzer_registers_all_three_detectors(tmp_path):
    report = analyze_repo(_repo(tmp_path), deadline_s=60)
    assert INVENTORY_VERSION == "inventory-1.1.0"
    keys = {fact["key"] for fact in report["facts"]}
    assert {"cookie_scan", "sdk_init_scan", "cmp_scan"} <= keys
    assert report["detectorStatuses"]["cookie_scan"] == "completed"


def test_detector_skips_after_deadline(tmp_path):
    assert scan_cookie(_repo(tmp_path), 0.0).status == "skipped"
