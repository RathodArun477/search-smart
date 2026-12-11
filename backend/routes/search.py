from time import perf_counter

from fastapi import APIRouter, HTTPException, Query, Request

from core.linear_scan import linear_search
from app.schema import ApproachResult, CompareResponse, Mode, SuggestResponse

router = APIRouter(tags=["search"])


def normalize_query(q: str) -> str:
    cleaned = q.strip().lower()
    if not cleaned:
        raise HTTPException(
            status_code=400,
            detail="Search query cannot be empty",
        )
    return cleaned


def run_approach(app, mode: Mode, q: str, limit: int) -> tuple[list[str], float]:
    start = perf_counter()
    if mode == "trie":
        results = app.state.trie.search(q, limit)
    else:
        results = linear_search(app.state.words, q, limit)
    elapsed_ms = (perf_counter() - start) * 1000
    return results, round(elapsed_ms, 4)


@router.get("/suggest", response_model=SuggestResponse)
def suggest(
    request: Request,
    q: str,
    mode: Mode = "trie",
    limit: int = Query(default=10, ge=1, le=50),
) -> SuggestResponse:
    cleaned = normalize_query(q)
    results, ms = run_approach(request.app, mode, cleaned, limit)
    return SuggestResponse(
        query=cleaned,
        mode=mode,
        count=len(results),
        results=results,
        timeMs=ms,
    )


@router.get("/compare", response_model=CompareResponse)
def compare(
    request: Request,
    q: str,
    limit: int = Query(default=10, ge=1, le=50),
) -> CompareResponse:
    cleaned = normalize_query(q)
    trie_results, trie_ms = run_approach(request.app, "trie", cleaned, limit)
    linear_results, linear_ms = run_approach(request.app, "linear", cleaned, limit)
    return CompareResponse(
        query=cleaned,
        trie=ApproachResult(results=trie_results, timeMs=trie_ms),
        linear=ApproachResult(results=linear_results, timeMs=linear_ms),
        sameResults=trie_results == linear_results,
    )
