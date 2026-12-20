from typing import Literal
from pydantic import BaseModel, Field

Mode = Literal["trie", "linear"]
SortOrder = Literal["alpha", "freq"]


class ProductItem(BaseModel):
    name: str
    category: str
    price: float
    rating: float


class CategoryInfo(BaseModel):
    id: str
    name: str
    count: int


class CategoriesResponse(BaseModel):
    source: str
    totalProducts: int
    categories: list[CategoryInfo]
    samplePrefixes: list[str]


class ProductsResponse(BaseModel):
    category: str
    total: int
    offset: int
    limit: int
    items: list[ProductItem]


class SuggestResponse(BaseModel):
    query: str
    mode: Mode
    sort: SortOrder = "alpha"
    fuzzyUsed: bool = False
    category: str = "all"
    count: int
    results: list[str]
    items: list[ProductItem] = Field(default_factory=list)
    categoryCounts: dict[str, int] = Field(default_factory=dict)
    timeMs: float


class ApproachResult(BaseModel):
    results: list[str]
    timeMs: float


class CompareResponse(BaseModel):
    query: str
    sort: SortOrder = "alpha"
    fuzzyUsed: bool = False
    category: str = "all"
    trie: ApproachResult
    linear: ApproachResult
    sameResults: bool
    items: list[ProductItem] = Field(default_factory=list)
    categoryCounts: dict[str, int] = Field(default_factory=dict)


class HealthResponse(BaseModel):
    status: str


class SelectProductRequest(BaseModel):
    name: str
    boost: int = Field(default=10, ge=1, le=100)


class SelectProductResponse(BaseModel):
    name: str
    freq: int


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
    scenario: str = "alpha"
    scenarios: list[str] = Field(default_factory=lambda: ["alpha"])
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
    scenario: str = "alpha"
    wordCount: int
    trieNodes: int
    buildTimeMs: float
    results: list[LivePrefixResult]


class SizeBenchmarkResponse(BaseModel):
    scenario: str = "alpha"
    size: int
    prefix: str
    matches: int
    trieUs: float
    linearUs: float
    speedup: float
    trieNodes: int
    trieNodesVisited: int
    linearNodesVisited: int
    buildMs: float
    cached: bool
