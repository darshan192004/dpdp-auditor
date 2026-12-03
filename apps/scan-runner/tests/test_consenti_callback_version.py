from scan_runner.cli import sanitize_inventory


def _report(version: str) -> dict[str, object]:
    return {
        "inventoryVersion": version,
        "facts": [{
            "key": "cookie_scan",
            "detectedAt": "2026-11-30T00:00:00Z",
            "signals": [{
                "detector": "cookie_scan", "kind": "field",
                "path": "app.js", "line": 1, "token": "cookie.google_analytics",
            }],
        }],
        "detectorStatuses": {"cookie_scan": "completed"},
    }


def test_both_inventory_versions_are_sanitised():
    for version in ("inventory-1.0.0", "inventory-1.1.0"):
        result = sanitize_inventory(_report(version))
        assert result is not None
        assert result["inventoryVersion"] == version


def test_unknown_version_is_rejected():
    assert sanitize_inventory(_report("inventory-9.9.9")) is None
