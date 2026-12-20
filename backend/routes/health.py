from fastapi import APIRouter, Request, Response

from app.schema import HealthResponse, StatsResponse

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.head("/health", status_code=200)
def health_head() -> Response:
    return Response(status_code=200)


@router.get("/stats", response_model=StatsResponse)
def stats(request: Request) -> StatsResponse:
    trie = request.app.state.trie
    return StatsResponse(
        wordCount=trie.size,
        trieNodes=trie.node_count(),
        buildTimeMs=request.app.state.build_time_ms,
    )
