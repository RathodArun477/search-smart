from fastapi import APIRouter, Request

from app.schema import HealthResponse, StatsResponse

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.get("/stats", response_model=StatsResponse)
def stats(request: Request) -> StatsResponse:
    trie = request.app.state.trie
    return StatsResponse(
        wordCount=trie.size,
        trieNodes=trie.node_count(),
        buildTimeMs=request.app.state.build_time_ms,
    )
