from scan_runner.dpdp_inventory.consenti_patterns import (
    CONSENT_LABELS,
    DOMAIN_SUFFIXES,
    TRACKER_PATTERNS,
    combined_pattern,
    slugify,
)


def test_pinned_snapshot_shape():
    assert len(TRACKER_PATTERNS) == 142
    assert len(DOMAIN_SUFFIXES) == 103
    assert len(CONSENT_LABELS) > 100


def test_slugs_are_token_safe():
    for slug, _ in (*TRACKER_PATTERNS, *DOMAIN_SUFFIXES):
        assert slug == slugify(slug)
        assert 1 <= len(slug) <= 120


def test_combined_pattern_reports_the_matched_slug():
    pattern, slugs = combined_pattern((("ga", "_ga"), ("ga4", "_ga_*")))
    match = pattern.search("const key = '_ga';")
    assert match is not None
    assert slugs[int(match.lastgroup[1:])] == "ga"


def test_combined_pattern_prefers_longer_overlapping_pinned_pattern():
    ga_pairs = tuple(pair for pair in TRACKER_PATTERNS if pair[1] in {"_ga", "_ga_*"})
    # Pinned caller order puts the shorter entry first; it must not shadow the longer one.
    assert [value for _, value in ga_pairs] == ["_ga", "_ga_*"]
    pattern, slugs = combined_pattern(ga_pairs)
    match = pattern.search("_ga_ABC")
    assert match is not None
    assert slugs[int(match.lastgroup[1:])] == "google_analytics_4"
