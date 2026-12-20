import csv
import gc
import random
import threading
from collections import OrderedDict
from pathlib import Path
from statistics import median
from time import perf_counter, perf_counter_ns
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request

from app.schema import (
    LiveBenchmarkResponse,
    LivePrefixResult,
    ScalingPoint,
    ScalingResponse,
    SizeBenchmarkResponse,
)
from core.linear_scan import linear_search
from core.trie import Trie

router = APIRouter(prefix="/benchmark", tags=["benchmark"])

Scenario = Literal["alpha", "freq", "fuzzy"]
SCENARIO_ORDER = ("alpha", "freq", "fuzzy")
SCENARIO_OPTS = {
    "alpha": {"sort": "alpha", "fuzzy": False},
    "freq": {"sort": "freq", "fuzzy": False},
    "fuzzy": {"sort": "alpha", "fuzzy": True},
}

RESULTS_CSV = Path(__file__).resolve().parents[2] / "benchmark" / "results" / "results.csv"
LIVE_PREFIXES = ("s", "co", "con", "comp", "zxqv")
LIVE_TYPOS = ("nke", "cofee", "wirless", "adids", "orgnic")


def _measure_us(fn, runs: int = 20, warmup: int = 3) -> float:
    for _ in range(warmup):
        fn()
    samples = []
    for _ in range(runs):
        start = perf_counter_ns()
        fn()
        samples.append((perf_counter_ns() - start) / 1_000)
    return round(median(samples), 3)


@router.get("/scaling", response_model=ScalingResponse)
def get_scaling(scenario: Scenario = "alpha") -> ScalingResponse:
    if not RESULTS_CSV.exists():
        raise HTTPException(
            status_code=404,
            detail="Benchmark results.csv not found. Run benchmark/run.py first.",
        )

    grouped: dict[tuple[int, str], dict[str, dict]] = {}
    available: set[str] = set()
    with RESULTS_CSV.open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            if row.get("limit") != "10":
                continue
            # Older results.csv files have no scenario column: treat them as alpha.
            row_scenario = row.get("scenario") or "alpha"
            available.add(row_scenario)
            if row_scenario != scenario:
                continue
            key = (int(row["size"]), row["prefix"])
            grouped.setdefault(key, {})[row["approach"]] = row

    points: list[ScalingPoint] = []
    sizes_set: set[int] = set()
    prefixes_order: list[str] = []

    for (size, prefix), pair in sorted(grouped.items()):
        trie_row = pair.get("trie")
        linear_row = pair.get("linear")
        if not trie_row or not linear_row:
            continue
        sizes_set.add(size)
        if prefix not in prefixes_order:
            prefixes_order.append(prefix)

        trie_us = float(trie_row["avg_us"])
        linear_us = float(linear_row["avg_us"])
        speedup = float(trie_row["speedup"]) if trie_row["speedup"] else (
            round(linear_us / trie_us, 2) if trie_us > 0 else 0.0
        )

        points.append(
            ScalingPoint(
                size=size,
                prefix=prefix,
                matches=int(trie_row["matches"]),
                trieAvgUs=round(trie_us, 2),
                linearAvgUs=round(linear_us, 2),
                speedup=round(speedup, 2),
                prefixWalkNodes=int(trie_row["prefix_walk_nodes"] or 0),
                buildMs=round(float(trie_row["build_ms"]), 2),
                trieNodes=int(trie_row["trie_nodes"]),
                listBytes=int(trie_row["list_bytes"]),
                trieBytes=int(trie_row["trie_bytes"]),
            )
        )

    return ScalingResponse(
        scenario=scenario,
        scenarios=[s for s in SCENARIO_ORDER if s in available],
        sizes=sorted(sizes_set),
        prefixes=prefixes_order,
        points=points,
    )


@router.get("/live", response_model=LiveBenchmarkResponse)
def run_live_benchmark(request: Request, scenario: Scenario = "alpha") -> LiveBenchmarkResponse:
    trie = request.app.state.trie
    words = request.app.state.words
    freqs = request.app.state.freqs
    total_words = len(words)
    opts = SCENARIO_OPTS[scenario]
    prefixes = LIVE_TYPOS if scenario == "fuzzy" else LIVE_PREFIXES
    runs = 20 if scenario == "alpha" else 10  # freq and fuzzy are slower

    results: list[LivePrefixResult] = []
    for prefix in prefixes:
        if scenario == "fuzzy":
            matches = len(linear_search(words, prefix, None, freqs=freqs, **opts))
        else:
            matches = sum(1 for w in words if w.startswith(prefix))
        trie_us = _measure_us(lambda p=prefix: trie.search(p, 10, **opts), runs=runs)
        linear_us = _measure_us(
            lambda p=prefix: linear_search(words, p, 10, freqs=freqs, **opts), runs=runs
        )
        speedup = round(linear_us / trie_us, 2) if trie_us > 0 else 0.0
        results.append(
            LivePrefixResult(
                prefix=prefix,
                matches=matches,
                trieUs=trie_us,
                linearUs=linear_us,
                speedup=speedup,
                trieNodesVisited=trie.nodes_visited(prefix),
                linearNodesVisited=total_words,
            )
        )

    return LiveBenchmarkResponse(
        scenario=scenario,
        wordCount=trie.size,
        trieNodes=trie.node_count(),
        buildTimeMs=request.app.state.build_time_ms,
        results=results,
    )


# ---- Dictionary-size slider ------------------------------------------------
# Subset tries are cached (most recent 1) so switching scenarios/prefixes on the
# same size does not rebuild, while keeping memory safe on 512 MB hosts.
_SIZE_CACHE: "OrderedDict[int, tuple[Trie, list[str], float]]" = OrderedDict()
_SIZE_CACHE_MAX = 1
_SIZE_CACHE_LOCK = threading.Lock()


def _trie_for_size(request: Request, n: int) -> tuple[Trie, list[str], float, bool]:
    """Return (trie, words, build_ms, was_cached) for a random n-word subset."""
    all_words = request.app.state.words
    if n >= len(all_words):
        return request.app.state.trie, all_words, request.app.state.build_time_ms, True
    with _SIZE_CACHE_LOCK:
        if n in _SIZE_CACHE:
            _SIZE_CACHE.move_to_end(n)
            trie, subset, build_ms = _SIZE_CACHE[n]
            return trie, subset, build_ms, True

        # Evict and collect before allocating a new large Trie to cap peak RAM.
        while len(_SIZE_CACHE) >= _SIZE_CACHE_MAX:
            _SIZE_CACHE.popitem(last=False)
        gc.collect()

        freqs = request.app.state.freqs
        subset = sorted(random.Random(42).sample(all_words, n))  # same subset as benchmark/run.py
        start = perf_counter()
        trie = Trie()
        for word in subset:
            trie.insert(word, freqs.get(word, 1))
        build_ms = round((perf_counter() - start) * 1000, 2)
        _SIZE_CACHE[n] = (trie, subset, build_ms)
        return trie, subset, build_ms, False


@router.get("/size", response_model=SizeBenchmarkResponse)
def benchmark_size(
    request: Request,
    n: int = Query(default=5_000, ge=100),
    prefix: str = "s",
    scenario: Scenario = "alpha",
) -> SizeBenchmarkResponse:
    """Time Trie vs linear scan on a random subset of n words (capped to the dataset)."""
    prefix = prefix.strip().lower()
    if not prefix or len(prefix) > 20:
        raise HTTPException(status_code=400, detail="prefix must be 1-20 characters")

    n = min(n, len(request.app.state.words))
    trie, words, build_ms, cached = _trie_for_size(request, n)
    freqs = request.app.state.freqs
    opts = SCENARIO_OPTS[scenario]
    runs = 20 if scenario == "alpha" else 10

    if scenario == "fuzzy":
        matches = len(linear_search(words, prefix, None, freqs=freqs, **opts))
    else:
        matches = sum(1 for w in words if w.startswith(prefix))
    trie_us = _measure_us(lambda: trie.search(prefix, 10, **opts), runs=runs)
    linear_us = _measure_us(lambda: linear_search(words, prefix, 10, freqs=freqs, **opts), runs=runs)

    return SizeBenchmarkResponse(
        scenario=scenario,
        size=len(words),
        prefix=prefix,
        matches=matches,
        trieUs=trie_us,
        linearUs=linear_us,
        speedup=round(linear_us / trie_us, 2) if trie_us > 0 else 0.0,
        trieNodes=trie.node_count(),
        trieNodesVisited=trie.nodes_visited(prefix),
        linearNodesVisited=len(words),
        buildMs=build_ms,
        cached=cached,
    )