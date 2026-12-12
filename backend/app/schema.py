from typing import Literal
from pydantic import BaseModel

Mode = Literal["trie", "linear"]


class SuggestResponse(BaseModel):
    query: str
    mode: Mode
    count: int
    results: list[str]
    timeMs: float


class ApproachResult(BaseModel):
    results: list[str]
    timeMs: float


class CompareResponse(BaseModel):
    query: str
    trie: ApproachResult
    linear: ApproachResult
    sameResults: bool


class HealthResponse(BaseModel):
    status: str


class StatsResponse(BaseModel):
    wordCount: int
    trieNodes: int
    buildTimeMs: float


class ScalingPoint(BaseModel):
    size: int
    prefix: str
    matches: int
    trieAvgUs: float
    linearAvgUs: float
    speedup: float
    prefixWalkNodes: int
    buildMs: float
    trieNodes: int
    listBytes: int
    trieBytes: int


class ScalingResponse(BaseModel):
    sizes: list[int]
    prefixes: list[str]
    points: list[ScalingPoint]


class LivePrefixResult(BaseModel):
    prefix: str
    matches: int
    trieUs: float
    linearUs: float
    speedup: float
    trieNodesVisited: int
    linearNodesVisited: int


class LiveBenchmarkResponse(BaseModel):
    wordCount: int
    trieNodes: int
    buildTimeMs: float
    results: list[LivePrefixResult]