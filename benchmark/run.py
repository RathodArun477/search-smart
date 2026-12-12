"""Benchmark Trie prefix search against a linear scan.

Run from the project root:
    python benchmark/run.py            # full run
    python benchmark/run.py --quick    # smoke test
Writes benchmark/results/results.csv and benchmark/results/chart.png.
Requires matplotlib (pip install matplotlib).
"""
from __future__ import annotations

import argparse
import csv
import gc
import platform
import random
import statistics
import sys
import time
import tracemalloc
from datetime import datetime, timezone
from functools import partial
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.core.linear_scan import linear_search  # noqa: E402
from backend.core.load_words import load_words  # noqa: E402
from backend.core.trie import Trie  # noqa: E402

SIZES = (100, 500, 1_000, 5_000, 10_000, 25_000)
PREFIXES = ("s", "co", "con", "comp", "zxqv")
LIMITS = (10, None)
LARGE_SIZE = 100_000


def build_trie(words) -> Trie:
    trie = Trie()
    for word in words:
        trie.insert(word)
    return trie


def pick_sizes(requested, available: int) -> list[int]:
    """Drop sizes bigger than the dataset, and benchmark the full dataset instead."""
    sizes = {min(size, available) for size in requested}
    if max(requested) > available:
        print(f"Note: dataset has {available:,} entries; larger sizes are capped to that.")
    return sorted(sizes)


def verify(trie: Trie, words: list[str], prefixes) -> None:
    for prefix in prefixes:
        for limit in LIMITS:
            expected = linear_search(words, prefix, limit)
            actual = trie.search(prefix, limit)
            if actual != expected:
                raise AssertionError(
                    f"Trie and linear scan disagree for prefix {prefix!r}, limit={limit}: "
                    f"{len(actual)} vs {len(expected)} results.")


def measure(fn, runs: int, warmup: int) -> dict:
    for _ in range(warmup):
        fn()
    samples = []
    for _ in range(runs):
        start = time.perf_counter_ns()
        fn()
        samples.append((time.perf_counter_ns() - start) / 1_000)
    ordered = sorted(samples)
    p95 = ordered[max(0, -(-95 * runs // 100) - 1)]
    return {
        "avg_us": round(statistics.fmean(samples), 4),
        "median_us": round(statistics.median(samples), 4),
        "p95_us": round(p95, 4),
        "min_us": round(ordered[0], 4),
        "max_us": round(ordered[-1], 4),
        "runs": runs,
    }


def traced_bytes(build) -> int:
    gc.collect()
    tracemalloc.start()
    try:
        built = build()  # keep the object alive while reading memory
        return tracemalloc.get_traced_memory()[0]
    finally:
        tracemalloc.stop()


def fresh(words):
    """New string objects, so that memory used by the words themselves is counted."""
    return (word.encode().decode() for word in words)


def build_cost(words: list[str]) -> tuple[Trie, dict]:
    start = time.perf_counter()
    trie = build_trie(words)
    build_ms = (time.perf_counter() - start) * 1000
    list_bytes = traced_bytes(lambda: list(fresh(words)))
    trie_bytes = traced_bytes(lambda: build_trie(fresh(words)))
    return trie, {
        "build_ms": round(build_ms, 4),
        "trie_nodes": trie.node_count(),
        "list_bytes": list_bytes,
        "trie_bytes": trie_bytes,
    }


def benchmark_size(words: list[str], args) -> list[dict]:
    size = len(words)
    trie, cost = build_cost(words)
    verify(trie, words, args.prefixes)
    rows = []
    gc.collect()
    gc.disable()
    try:
        for limit in LIMITS:
            for prefix in args.prefixes:
                matches = sum(word.startswith(prefix) for word in words)
                searches = {
                    "trie": partial(trie.search, prefix, limit),
                    "linear": partial(linear_search, words, prefix, limit),
                }
                stats = {}
                for name, fn in searches.items():
                    large = size >= LARGE_SIZE
                    runs = min(args.runs, args.large_runs) if large else args.runs
                    stats[name] = measure(fn, runs, min(args.warmup, runs))
                visited = getattr(trie, "nodes_visited", None)
                for name in searches:
                    speedup = ""
                    if name == "trie" and stats["trie"]["avg_us"]:
                        speedup = round(stats["linear"]["avg_us"] / stats["trie"]["avg_us"], 4)
                    rows.append({
                        "size": size, "prefix": prefix, "prefix_len": len(prefix),
                        "matches": matches, "limit": "all" if limit is None else limit,
                        "approach": name, **stats[name], "speedup": speedup,
                        "prefix_walk_nodes": visited(prefix) if visited and name == "trie" else "",
                        **cost,
                    })
    finally:
        gc.enable()
    return rows


def write_csv(rows: list[dict], path: Path) -> None:
    run_info = {"python": platform.python_version(), "os": platform.platform(),
                "date": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=[*rows[0], *run_info])
        writer.writeheader()
        writer.writerows({**row, **run_info} for row in rows)


def plot(rows: list[dict], prefix: str, path: Path) -> bool:
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ModuleNotFoundError:
        print("Note: skipping chart.png (matplotlib not installed).")
        return False

    fig, ax = plt.subplots(figsize=(9, 5.5))
    plotted_any = False
    for approach in ("trie", "linear"):
        points = [(r["size"], r["avg_us"]) for r in rows
                  if r["approach"] == approach and r["prefix"] == prefix and r["limit"] == 10]
        if points:
            ax.plot(*zip(*points), marker="o", label=approach)
            plotted_any = True
    if not plotted_any:
        plt.close(fig)
        return False
    sizes = sorted({r["size"] for r in rows})
    ax.set_xscale("log")
    ax.set_yscale("log")  # keeps the small Trie timings readable
    ax.set_xticks(sizes, [f"{size:,}" for size in sizes], rotation=45)
    ax.minorticks_off()
    ax.yaxis.set_major_formatter("{x:g}")
    ax.set_yticks([t for t in (1, 2, 5, 10, 20, 50, 100, 200, 500)
                   if ax.get_ylim()[0] <= t <= ax.get_ylim()[1]])
    ax.set_xlabel("Dictionary size (entries)")
    ax.set_ylabel("Average latency (microseconds)")
    ax.set_title(f"SearchSmart: Trie vs linear scan (prefix '{prefix}', limit=10)")
    ax.grid(True, alpha=0.25)
    ax.legend()
    fig.tight_layout()
    fig.savefig(path, dpi=160)
    plt.close(fig)
    return True


def print_summary(rows: list[dict], prefix: str) -> None:
    print(f"\nlimit=10, prefix '{prefix}'")
    print(f"{'size':>9} {'trie us':>10} {'linear us':>10} {'speed-up':>9} "
          f"{'build ms':>9} {'memory':>7}")
    picked = [r for r in rows if r["prefix"] == prefix and r["limit"] == 10]
    for trie, linear in zip(picked[::2], picked[1::2]):
        print(f"{trie['size']:>9,} {trie['avg_us']:>10.2f} {linear['avg_us']:>10.2f} "
              f"{trie['speedup']:>8.2f}x {trie['build_ms']:>9.1f} "
              f"{trie['trie_bytes'] / trie['list_bytes']:>6.1f}x")
    print("memory = Trie bytes / list bytes. All prefixes and limits are in results.csv.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", type=Path, default=ROOT / "data" / "products.json")
    parser.add_argument("--out", type=Path, default=ROOT / "benchmark" / "results")
    parser.add_argument("--sizes", type=int, nargs="+")
    parser.add_argument("--prefixes", nargs="+", default=list(PREFIXES))
    parser.add_argument("--runs", type=int)
    parser.add_argument("--warmup", type=int)
    parser.add_argument("--quick", action="store_true",
                        help="30 runs and 5 warmups, for a fast check")
    args = parser.parse_args()

    args.sizes = args.sizes or list(SIZES)
    args.runs = args.runs if args.runs is not None else (30 if args.quick else 1000)
    args.warmup = args.warmup if args.warmup is not None else (5 if args.quick else 200)
    args.large_runs = 10 if args.quick else 200
    if args.runs < 1 or args.warmup < 0 or min(args.sizes) < 1:
        parser.error("--runs and --sizes must be at least 1, --warmup at least 0")

    words = load_words(args.data)
    if not words:
        print(f"No words loaded from {args.data}", file=sys.stderr)
        return 1

    rows = []
    for size in pick_sizes(args.sizes, len(words)):
        print(f"Benchmarking {size:,} entries...")
        subset = sorted(random.Random(42).sample(words, size))
        rows += benchmark_size(subset, args)

    args.out.mkdir(parents=True, exist_ok=True)
    write_csv(rows, args.out / "results.csv")
    chart_prefix = args.prefixes[0]
    plotted = plot(rows, chart_prefix, args.out / "chart.png")
    print_summary(rows, chart_prefix)
    saved = "results.csv and chart.png" if plotted else "results.csv"
    print(f"\nSaved {saved} to {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
