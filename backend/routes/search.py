from time import perf_counter

from fastapi import APIRouter, HTTPException, Query, Request

from app.schema import ApproachResult, CompareResponse, Mode, SortOrder, SuggestResponse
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


def run_approach(
    trie,
    words: list[str],
    freqs: dict[str, int],
    mode: Mode,
    q: str,
    limit: int,
    sort: SortOrder = "alpha",
    fuzzy: bool = True,
) -> tuple[list[str], float]:
    start = perf_counter()
    if mode == "trie":
        results = trie.search(q, limit, sort=sort, fuzzy=fuzzy)
    else:
        results = linear_search(words, q, limit, sort=sort, freqs=freqs, fuzzy=fuzzy)
    elapsed_ms = (perf_counter() - start) * 1000
    return results, round(elapsed_ms, 4)


@router.get("/suggest", response_model=SuggestResponse)
def suggest(
    request: Request,
    q: str,
    mode: Mode = "trie",
    sort: SortOrder = "alpha",
    fuzzy: bool = True,
    category: str = "all",
    limit: int = Query(default=10, ge=1, le=50),
) -> SuggestResponse:
    cleaned = normalize_query(q)
    canonical_cat, trie, words = resolve_category(request.app, category)
    results, ms = run_approach(
        trie, words, request.app.state.freqs, mode, cleaned, limit, sort=sort, fuzzy=fuzzy
    )
    fuzzy_used = bool(results) and not any(r.startswith(cleaned) for r in results)
    items, category_counts = build_product_items(request.app.state.catalog_items, results)
    return SuggestResponse(
        query=cleaned,
        mode=mode,
        sort=sort,
        fuzzyUsed=fuzzy_used,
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
    sort: SortOrder = "alpha",
    fuzzy: bool = True,
    category: str = "all",
    limit: int = Query(default=10, ge=1, le=50),
) -> CompareResponse:
    cleaned = normalize_query(q)
    canonical_cat, trie, words = resolve_category(request.app, category)
    freqs = request.app.state.freqs
    trie_results, trie_ms = run_approach(
        trie, words, freqs, "trie", cleaned, limit, sort=sort, fuzzy=fuzzy
    )
    linear_results, linear_ms = run_approach(
        trie, words, freqs, "linear", cleaned, limit, sort=sort, fuzzy=fuzzy
    )
    fuzzy_used = bool(trie_results) and not any(r.startswith(cleaned) for r in trie_results)
    items, category_counts = build_product_items(request.app.state.catalog_items, trie_results)
    return CompareResponse(
        query=cleaned,
        sort=sort,
        fuzzyUsed=fuzzy_used,
        category=canonical_cat,
        trie=ApproachResult(results=trie_results, timeMs=trie_ms),
        linear=ApproachResult(results=linear_results, timeMs=linear_ms),
        sameResults=trie_results == linear_results,
        items=items,
        categoryCounts=category_counts,
    )
