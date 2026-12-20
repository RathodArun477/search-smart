import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health_and_stats(client):
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    stats = client.get("/stats")
    assert stats.status_code == 200
    stats_body = stats.json()
    assert stats_body["wordCount"] > 0
    assert stats_body["trieNodes"] > 0
    assert stats_body["buildTimeMs"] >= 0


def test_suggest_and_cors(client):
    res = client.get("/suggest", params={"q": "co", "mode": "trie", "limit": 5}, headers={"origin": "http://localhost:5173"})
    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "http://localhost:5173"
    body = res.json()
    assert body["query"] == "co"
    assert body["mode"] == "trie"
    assert body["count"] == len(body["results"]) <= 5
    assert all(r.startswith("co") for r in body["results"])


def test_compare_matches(client):
    res = client.get("/compare", params={"q": "sm", "limit": 5})
    assert res.status_code == 200
    body = res.json()
    assert body["sameResults"] is True
    assert body["trie"]["results"] == body["linear"]["results"]


def test_empty_query_returns_400(client):
    res = client.get("/suggest", params={"q": "  "})
    assert res.status_code == 400
    assert res.json()["detail"] == "Search query cannot be empty"


def test_benchmark_scaling_and_live(client):
    scaling = client.get("/benchmark/scaling")
    assert scaling.status_code == 200
    scaling_body = scaling.json()
    assert len(scaling_body["sizes"]) > 0
    assert len(scaling_body["prefixes"]) > 0
    assert len(scaling_body["points"]) > 0

    live = client.get("/benchmark/live")
    assert live.status_code == 200
    live_body = live.json()
    assert live_body["wordCount"] > 0
    assert len(live_body["results"]) == 5
    for row in live_body["results"]:
        assert row["linearNodesVisited"] == live_body["wordCount"]
        assert row["trieNodesVisited"] <= len(row["prefix"])


def test_categories_and_products(client):
    cats = client.get("/categories")
    assert cats.status_code == 200
    cats_body = cats.json()
    assert cats_body["totalProducts"] == 25000
    assert len(cats_body["categories"]) == 8
    assert sum(c["count"] for c in cats_body["categories"]) == 25000
    assert len(cats_body["samplePrefixes"]) >= 3

    all_prods = client.get("/products", params={"category": "all", "limit": 8})
    assert all_prods.status_code == 200
    all_body = all_prods.json()
    assert all_body["category"] == "all"
    assert all_body["total"] == 25000
    assert len(all_body["items"]) == 8

    elec = client.get("/products", params={"category": "Electronics", "limit": 6})
    assert elec.status_code == 200
    elec_body = elec.json()
    assert elec_body["category"] == "Electronics"
    assert len(elec_body["items"]) == 6
    assert all(item["category"] == "Electronics" for item in elec_body["items"])
    assert all(not any(ch.isdigit() for ch in item["name"]) for item in elec_body["items"])


def test_category_filtered_search_and_no_numbers(client):
    cmp_res = client.get("/compare", params={"q": "wi", "category": "Electronics", "limit": 5})
    assert cmp_res.status_code == 200
    cmp_body = cmp_res.json()
    assert cmp_body["category"] == "Electronics"
    assert cmp_body["sameResults"] is True
    assert len(cmp_body["items"]) == len(cmp_body["trie"]["results"])
    assert all(item["category"] == "Electronics" for item in cmp_body["items"])
    assert all(not any(ch.isdigit() for ch in item["name"]) for item in cmp_body["items"])

    sug_res = client.get("/suggest", params={"q": "or", "mode": "trie", "category": "grocery_gourmet", "limit": 5})
    assert sug_res.status_code == 200
    sug_body = sug_res.json()
    assert sug_body["category"] == "Grocery & Gourmet"
    assert all(item["category"] == "Grocery & Gourmet" for item in sug_body["items"])

    bad_res = client.get("/products", params={"category": "nonexistent"})
    assert bad_res.status_code == 400
    assert "Unknown category" in bad_res.json()["detail"]


def test_frequency_sorted_search_and_parity(client):
    cmp_res = client.get("/compare", params={"q": "co", "sort": "freq", "limit": 8})
    assert cmp_res.status_code == 200
    cmp_body = cmp_res.json()
    assert cmp_body["sort"] == "freq"
    assert cmp_body["sameResults"] is True
    ratings = [item["rating"] for item in cmp_body["items"]]
    assert ratings == sorted(ratings, reverse=True)

    sug_res = client.get("/suggest", params={"q": "co", "mode": "trie", "sort": "freq", "limit": 8})
    assert sug_res.status_code == 200
    sug_body = sug_res.json()
    assert sug_body["sort"] == "freq"
    assert sug_body["results"] == cmp_body["trie"]["results"]


def test_fuzzy_typo_fallback_and_parity(client):
    cmp_res = client.get("/compare", params={"q": "adiddas", "limit": 5})
    assert cmp_res.status_code == 200
    cmp_body = cmp_res.json()
    assert cmp_body["fuzzyUsed"] is True
    assert cmp_body["sameResults"] is True
    assert len(cmp_body["trie"]["results"]) > 0
    assert all(r.startswith("adidas") for r in cmp_body["trie"]["results"])

    off_res = client.get("/suggest", params={"q": "adiddas", "fuzzy": False, "limit": 5})
    assert off_res.status_code == 200
    off_body = off_res.json()
    assert off_body["fuzzyUsed"] is False
    assert off_body["results"] == []


def test_select_product_boosts_frequency_rank(client):
    initial = client.get("/suggest", params={"q": "co", "sort": "freq", "limit": 10}).json()
    target_name = initial["results"][-1]

    boost = client.post("/products/select", json={"name": target_name, "boost": 100})
    assert boost.status_code == 200
    assert boost.json()["name"] == target_name

    updated = client.get("/compare", params={"q": "co", "sort": "freq", "limit": 10}).json()
    assert updated["sameResults"] is True
    assert updated["trie"]["results"][0] == target_name


def test_benchmark_size_scenarios_and_cache(client):
    from routes.benchmark import _SIZE_CACHE, _SIZE_CACHE_LOCK

    with _SIZE_CACHE_LOCK:
        _SIZE_CACHE.clear()

    first = client.get("/benchmark/size", params={"n": 1000, "prefix": "s", "scenario": "alpha"})
    assert first.status_code == 200
    first_body = first.json()
    assert first_body["scenario"] == "alpha"
    assert first_body["size"] == 1000
    assert first_body["prefix"] == "s"
    assert first_body["cached"] is False
    assert first_body["linearNodesVisited"] == 1000
    assert first_body["trieNodesVisited"] <= 1
    assert first_body["trieUs"] >= 0
    assert first_body["linearUs"] >= 0

    for scenario, prefix in [("freq", "co"), ("fuzzy", "nke")]:
        res = client.get("/benchmark/size", params={"n": 1000, "prefix": prefix, "scenario": scenario})
        assert res.status_code == 200
        body = res.json()
        assert body["scenario"] == scenario
        assert body["size"] == 1000
        assert body["cached"] is True

    capped = client.get("/benchmark/size", params={"n": 999999, "prefix": "s", "scenario": "alpha"})
    assert capped.status_code == 200
    capped_body = capped.json()
    assert capped_body["size"] == 25000
    assert capped_body["cached"] is True


def test_benchmark_size_validation(client):
    empty_prefix = client.get("/benchmark/size", params={"n": 1000, "prefix": "   "})
    assert empty_prefix.status_code == 400

    long_prefix = client.get("/benchmark/size", params={"n": 1000, "prefix": "a" * 21})
    assert long_prefix.status_code == 400

    small_n = client.get("/benchmark/size", params={"n": 50, "prefix": "s"})
    assert small_n.status_code == 422

    bad_scenario = client.get("/benchmark/size", params={"n": 1000, "prefix": "s", "scenario": "invalid"})
    assert bad_scenario.status_code == 422

