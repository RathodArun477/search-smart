import asyncio
import json

from app.main import app


async def _asgi_get(path: str, query_string: bytes = b"", headers=None):
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "GET",
        "path": path,
        "query_string": query_string,
        "headers": headers or [],
    }
    status = None
    resp_headers = {}
    body = b""

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(msg):
        nonlocal status, resp_headers, body
        if msg["type"] == "http.response.start":
            status = msg["status"]
            resp_headers = {k.decode(): v.decode() for k, v in msg["headers"]}
        elif msg["type"] == "http.response.body":
            body += msg.get("body", b"")

    await app(scope, receive, send)
    return status, resp_headers, json.loads(body)


def _run_requests(requests):
    async def runner():
        async with app.router.lifespan_context(app):
            return [await _asgi_get(p, qs, hdrs) for p, qs, hdrs in requests]

    return asyncio.run(runner())


def test_health_and_stats():
    (health_status, _, health_body), (stats_status, _, stats_body) = _run_requests([
        ("/health", b"", []),
        ("/stats", b"", []),
    ])
    assert health_status == 200
    assert health_body == {"status": "ok"}

    assert stats_status == 200
    assert stats_body["wordCount"] > 0
    assert stats_body["trieNodes"] > 0
    assert stats_body["buildTimeMs"] >= 0


def test_suggest_and_cors():
    status, headers, body = _run_requests([
        ("/suggest", b"q=co&mode=trie&limit=5", [(b"origin", b"http://localhost:5173")]),
    ])[0]
    assert status == 200
    assert headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert body["query"] == "co"
    assert body["mode"] == "trie"
    assert body["count"] == len(body["results"]) <= 5
    assert all(r.startswith("co") for r in body["results"])


def test_compare_matches():
    status, _, body = _run_requests([
        ("/compare", b"q=sm&limit=5", []),
    ])[0]
    assert status == 200
    assert body["sameResults"] is True
    assert body["trie"]["results"] == body["linear"]["results"]


def test_empty_query_returns_400():
    status, _, body = _run_requests([
        ("/suggest", b"q=%20%20", []),
    ])[0]
    assert status == 400
    assert body["detail"] == "Search query cannot be empty"


def test_benchmark_scaling_and_live():
    (scaling_status, _, scaling_body), (live_status, _, live_body) = _run_requests([
        ("/benchmark/scaling", b"", []),
        ("/benchmark/live", b"", []),
    ])
    assert scaling_status == 200
    assert len(scaling_body["sizes"]) > 0
    assert len(scaling_body["prefixes"]) > 0
    assert len(scaling_body["points"]) > 0

    assert live_status == 200
    assert live_body["wordCount"] > 0
    assert len(live_body["results"]) == 5
    for row in live_body["results"]:
        assert row["linearNodesVisited"] == live_body["wordCount"]
        assert row["trieNodesVisited"] <= len(row["prefix"])


def test_categories_and_products():
    (cats_status, _, cats_body), (all_status, _, all_body), (elec_status, _, elec_body) = _run_requests([
        ("/categories", b"", []),
        ("/products", b"category=all&limit=8", []),
        ("/products", b"category=Electronics&limit=6", []),
    ])
    assert cats_status == 200
    assert cats_body["totalProducts"] == 25000
    assert len(cats_body["categories"]) == 8
    assert sum(c["count"] for c in cats_body["categories"]) == 25000
    assert len(cats_body["samplePrefixes"]) >= 3

    assert all_status == 200
    assert all_body["category"] == "all"
    assert all_body["total"] == 25000
    assert len(all_body["items"]) == 8

    assert elec_status == 200
    assert elec_body["category"] == "Electronics"
    assert len(elec_body["items"]) == 6
    assert all(item["category"] == "Electronics" for item in elec_body["items"])
    assert all(not any(ch.isdigit() for ch in item["name"]) for item in elec_body["items"])


def test_category_filtered_search_and_no_numbers():
    (cmp_status, _, cmp_body), (sug_status, _, sug_body), (bad_status, _, bad_body) = _run_requests([
        ("/compare", b"q=wi&category=Electronics&limit=5", []),
        ("/suggest", b"q=or&mode=trie&category=grocery_gourmet&limit=5", []),
        ("/products", b"category=nonexistent", []),
    ])
    assert cmp_status == 200
    assert cmp_body["category"] == "Electronics"
    assert cmp_body["sameResults"] is True
    assert len(cmp_body["items"]) == len(cmp_body["trie"]["results"])
    assert all(item["category"] == "Electronics" for item in cmp_body["items"])
    assert all(not any(ch.isdigit() for ch in item["name"]) for item in cmp_body["items"])

    assert sug_status == 200
    assert sug_body["category"] == "Grocery & Gourmet"
    assert all(item["category"] == "Grocery & Gourmet" for item in sug_body["items"])

    assert bad_status == 400
    assert "Unknown category" in bad_body["detail"]


def test_frequency_sorted_search_and_parity():
    (cmp_status, _, cmp_body), (sug_status, _, sug_body) = _run_requests([
        ("/compare", b"q=co&sort=freq&limit=8", []),
        ("/suggest", b"q=co&mode=trie&sort=freq&limit=8", []),
    ])
    assert cmp_status == 200
    assert cmp_body["sort"] == "freq"
    assert cmp_body["sameResults"] is True
    ratings = [item["rating"] for item in cmp_body["items"]]
    assert ratings == sorted(ratings, reverse=True)

    assert sug_status == 200
    assert sug_body["sort"] == "freq"
    assert sug_body["results"] == cmp_body["trie"]["results"]


def test_fuzzy_typo_fallback_and_parity():
    (cmp_status, _, cmp_body), (off_status, _, off_body) = _run_requests([
        ("/compare", b"q=adiddas&limit=5", []),
        ("/suggest", b"q=adiddas&fuzzy=false&limit=5", []),
    ])
    assert cmp_status == 200
    assert cmp_body["fuzzyUsed"] is True
    assert cmp_body["sameResults"] is True
    assert len(cmp_body["trie"]["results"]) > 0
    assert all(r.startswith("adidas") for r in cmp_body["trie"]["results"])

    assert off_status == 200
    assert off_body["fuzzyUsed"] is False
    assert off_body["results"] == []
