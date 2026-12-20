import csv
from pathlib import Path
from statistics import median
from time import perf_counter_ns
from typing import Literal

from fastapi import APIRouter, HTTPException, Request

from app.schema import (
    LiveBenchmarkResponse,
    LivePrefixResult,
    ScalingPoint,
    ScalingResponse,
)
from core.linear_scan import linear_search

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