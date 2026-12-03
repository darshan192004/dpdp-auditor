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


def test_sdk_init_matches_catalog_init_keys(tmp_path):
    (tmp_path / "sdk.js").write_text(
        "const sdk = googleAnalytics;\n"
        "const pixel = metaPixel;\n"
        "Sentry.init();\n",
        encoding="utf-8",
    )
    tokens = {signal["token"] for signal in scan_sdk_init(tmp_path, float("inf")).signals}
    assert {
        "sdk_init.google_analytics",
        "sdk_init.meta_pixel",
        "sdk_init.sentry",
    } <= tokens
    assert all(
        raw not in token
        for token in tokens
        for raw in ("googleAnalytics", "metaPixel", "Sentry")
    )


def test_cmp_matches_vendor_domain_and_label(tmp_path):
    (tmp_path / "cmp.js").write_text(
        "https://www.cookielaw.org/script.js\n"
        "Accept all\n",
        encoding="utf-8",
    )
    tokens = {signal["token"] for signal in scan_cmp(tmp_path, float("inf")).signals}
    assert {"cmp.onetrust", "cmp.consent_action"} <= tokens
    assert all(
        "cookielaw.org" not in token and "Accept all" not in token for token in tokens
    )


def test_all_detector_slugs_are_allowlisted(tmp_path):
    from scan_runner.dpdp_inventory import consenti_patterns as patterns

    allowed = {
        slug
        for slug, _ in (
            *patterns.TRACKER_PATTERNS,
            *patterns.DOMAIN_SUFFIXES,
            *patterns.SDK_INIT_KEYS,
            *patterns.CMP_VENDOR_DOMAINS,
        )
    } | {patterns.CMP_LABEL_SLUG}
    values = [
        *(value for _, value in patterns.TRACKER_PATTERNS),
        *(value for _, value in patterns.DOMAIN_SUFFIXES),
        *patterns.CONSENT_LABELS,
        *(value for _, value in patterns.SDK_INIT_KEYS),
        *(value for _, value in patterns.CMP_VENDOR_DOMAINS),
    ]
    (tmp_path / "all.js").write_text("\n".join(values), encoding="utf-8")
    for detector in (scan_cookie, scan_sdk_init, scan_cmp):
        for signal in detector(tmp_path, float("inf")).signals:
            assert signal["token"].split(".", 1)[1] in allowed
