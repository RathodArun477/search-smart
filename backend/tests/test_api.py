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
