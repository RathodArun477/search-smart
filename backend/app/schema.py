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