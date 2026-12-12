from __future__ import annotations

from collections import Counter

from fastapi import HTTPException

from app.schema import ProductItem
from core.trie import Trie

DEFAULT_SAMPLE_PREFIXES = ("organic", "adidas", "coffee", "nike", "wireless", "zxqv")


def fallback_price(name: str) -> float:
    h = 0
    for ch in name:
        h = (h * 31 + ord(ch)) % 10_000
    return round(12 + (h % 140) + (0.99 if h % 2 == 0 else 0.49), 2)


def fallback_rating(name: str) -> float:
    h = 0
    for ch in name:
        h = (h * 17 + ord(ch)) % 100
    return round(4.0 + (h % 10) * 0.1, 1)


def to_product_item(catalog_items: dict[str, dict], name: str) -> ProductItem:
    meta = catalog_items.get(name) or {}
    return ProductItem(
        name=name,
        category=meta.get("category") or "General",
        price=float(meta["price"]) if meta.get("price") is not None else fallback_price(name),
        rating=float(meta["rating"]) if meta.get("rating") is not None else fallback_rating(name),
    )


def build_product_items(
    catalog_items: dict[str, dict],
    names: list[str],
) -> tuple[list[ProductItem], dict[str, int]]:
    items = [to_product_item(catalog_items, name) for name in names]
    counts = dict(Counter(item.category for item in items))
    return items, counts


def resolve_category(app, category: str | None) -> tuple[str, Trie, list[str]]:
    raw = (category or "").strip()
    if not raw or raw.lower() == "all":
        return "all", app.state.trie, app.state.words

    canonical = app.state.category_lookup.get(raw.lower())
    if not canonical:
        raise HTTPException(status_code=400, detail=f"Unknown category: {category}")
    return canonical, app.state.category_tries[canonical], app.state.category_words[canonical]


def build_showcase(
    category_order: list[str],
    category_words: dict[str, list[str]],
) -> list[str]:
    """Interleave products across all categories for a balanced default storefront."""
    if not category_order:
        return []
    # Pick mid-alphabet items first (more descriptive names than 'a ...') then wrap around
    buckets: dict[str, list[str]] = {}
    for cat in category_order:
        words = category_words.get(cat, [])
        if not words:
            buckets[cat] = []
            continue
        mid = len(words) // 4
        buckets[cat] = words[mid:] + words[:mid]

    showcase: list[str] = []
    max_len = max((len(v) for v in buckets.values()), default=0)
    for idx in range(max_len):
        for cat in category_order:
            bucket = buckets[cat]
            if idx < len(bucket):
                showcase.append(bucket[idx])
    return showcase


def pick_sample_prefixes(words: list[str]) -> list[str]:
    available = [
        p for p in DEFAULT_SAMPLE_PREFIXES[:-1]
        if any(w.startswith(p) for w in words)
    ]
    return [*available, "zxqv"]
