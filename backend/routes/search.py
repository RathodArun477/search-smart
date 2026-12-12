from time import perf_counter

from fastapi import APIRouter, HTTPException, Query, Request

from app.schema import ApproachResult, CompareResponse, Mode, SuggestResponse
from core.catalog import build_product_items, resolve_category
from core.linear_scan import linear_search

router = APIRouter(tags=["search"])


def normalize_query(q: str) -> str:
    cleaned = q.strip().lower()
    if not cleaned:
        raise HTTPException(
            status_code=400,
            detail="Search query cannot be empty",
        )
    return cleaned


def run_approach(trie, words: list[str], mode: Mode, q: str, limit: int) -> tuple[list[str], float]:
    start = perf_counter()
    if mode == "trie":
        results = trie.search(q, limit)
    else:
        results = linear_search(words, q, limit)
    elapsed_ms = (perf_counter() - start) * 1000
    return results, round(elapsed_ms, 4)


@router.get("/suggest", response_model=SuggestResponse)
def suggest(
    request: Request,
    q: str,
    mode: Mode = "trie",
    category: str = "all",
    limit: int = Query(default=10, ge=1, le=50),
) -> SuggestResponse:
    cleaned = normalize_query(q)
    canonical_cat, trie, words = resolve_category(request.app, category)
    results, ms = run_approach(trie, words, mode, cleaned, limit)
    items, category_counts = build_product_items(request.app.state.catalog_items, results)
    return SuggestResponse(
        query=cleaned,
        mode=mode,
        category=canonical_cat,
        count=len(results),
        results=results,
        items=items,
        categoryCounts=category_counts,
        timeMs=ms,
    )


@router.get("/compare", response_model=CompareResponse)
def compare(
    request: Request,
    q: str,
    category: str = "all",
    limit: int = Query(default=10, ge=1, le=50),
) -> CompareResponse:
    cleaned = normalize_query(q)
    canonical_cat, trie, words = resolve_category(request.app, category)
    trie_results, trie_ms = run_approach(trie, words, "trie", cleaned, limit)
    linear_results, linear_ms = run_approach(trie, words, "linear", cleaned, limit)
    items, category_counts = build_product_items(request.app.state.catalog_items, trie_results)
    return CompareResponse(
        query=cleaned,
        category=canonical_cat,
        trie=ApproachResult(results=trie_results, timeMs=trie_ms),
        linear=ApproachResult(results=linear_results, timeMs=linear_ms),
        sameResults=trie_results == linear_results,
        items=items,
        categoryCounts=category_counts,
    )
