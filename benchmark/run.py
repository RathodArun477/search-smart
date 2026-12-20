"""Benchmark Trie prefix search against a linear scan.

Three scenarios are measured for every dictionary size:
    alpha  prefix search, results sorted A-Z
    freq   prefix search, results ranked by popularity
    fuzzy  misspelled prefix, 1-edit typo fallback

Run from the project root:
    python benchmark/run.py            # full run
    python benchmark/run.py --quick    # smoke test
Writes results.csv, summary.md and chart*.png to benchmark/results/.
Requires matplotlib for the charts (pip install matplotlib).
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
TYPO_PREFIXES = ("nke", "cofee", "wirless", "adids", "orgnic")
LIMITS = (10, None)
LARGE_SIZE = 100_000

# How each scenario calls Trie.search / linear_search.
SCENARIOS = {
    "alpha": {"sort": "alpha", "fuzzy": False},
    "freq": {"sort": "freq", "fuzzy": False},
    "fuzzy": {"sort": "alpha", "fuzzy": True},
}
LABELS = {
    "alpha": "A-Z prefix search",
    "freq": "frequency-ranked prefix search",
    "fuzzy": "typo (1-edit) fallback search",
}


def build_trie(words, freqs: dict[str, int] | None = None) -> Trie:
    trie = Trie()
    for word in words:
        trie.insert(word, freqs[word] if freqs else 1)
    return trie


def make_freqs(words: list[str]) -> dict[str, int]:
    """Deterministic popularity scores, so the freq scenario is repeatable."""
    rng = random.Random(7)
    return {word: rng.randint(1, 100) for word in words}


def pick_sizes(requested, available: int) -> list[int]:
    """Drop sizes bigger than the dataset, and benchmark the full dataset instead."""
    sizes = {min(size, available) for size in requested}
    if max(requested) > available:
        print(f"Note: dataset has {available:,} entries; larger sizes are capped to that.")
    return sorted(sizes)


def build_plan(args) -> list[tuple[str, str]]:
    """(scenario, prefix) pairs to measure."""
    plan = []
    for scenario in args.scenarios:
        prefixes = args.typos if scenario == "fuzzy" else args.prefixes
        plan += [(scenario, prefix) for prefix in prefixes]
    return plan


def chart_prefix(args, scenario: str) -> str:
    return (args.typos if scenario == "fuzzy" else args.prefixes)[0]


def verify(trie: Trie, words: list[str], freqs: dict[str, int], plan) -> None:
    for scenario, prefix in plan:
        opts = SCENARIOS[scenario]
        for limit in LIMITS:
            expected = linear_search(words, prefix, limit, freqs=freqs, **opts)
            actual = trie.search(prefix, limit, **opts)
            if actual != expected:
                raise AssertionError(
                    f"Trie and linear scan disagree [{scenario}] for prefix {prefix!r}, "
                    f"limit={limit}: {len(actual)} vs {len(expected)} results.")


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


def run_counts(scenario: str, size: int, args) -> tuple[int, int]:
    """freq and fuzzy searches are much slower, so they use fewer runs."""
    runs = args.runs
    if scenario != "alpha":
        runs = min(runs, args.heavy_runs)
    if size >= LARGE_SIZE:
        runs = min(runs, args.large_runs)
    warmup = min(args.warmup, runs if scenario == "alpha" else max(1, runs // 5))
    return runs, warmup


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


def build_cost(words: list[str], freqs: dict[str, int]) -> tuple[Trie, dict]:
    start = time.perf_counter()
    trie = build_trie(words, freqs)
    build_ms = (time.perf_counter() - start) * 1000
    list_bytes = traced_bytes(lambda: list(fresh(words)))
    trie_bytes = traced_bytes(lambda: build_trie(fresh(words), freqs))
    return trie, {
        "build_ms": round(build_ms, 4),
        "trie_nodes": trie.node_count(),
        "list_bytes": list_bytes,
        "trie_bytes": trie_bytes,
    }


def benchmark_size(words: list[str], args) -> list[dict]:
    size = len(words)
    freqs = make_freqs(words)
    trie, cost = build_cost(words, freqs)
    plan = build_plan(args)
    verify(trie, words, freqs, plan)
    rows = []
    gc.collect()
    gc.disable()
    try:
        for scenario, prefix in plan:
            opts = SCENARIOS[scenario]
            runs, warmup = run_counts(scenario, size, args)
            for limit in LIMITS:
                if scenario == "fuzzy":
                    matches = len(linear_search(words, prefix, None, freqs=freqs, **opts))
                else:
                    matches = sum(word.startswith(prefix) for word in words)
                searches = {
                    "trie": partial(trie.search, prefix, limit, **opts),
                    "linear": partial(linear_search, words, prefix, limit, freqs=freqs, **opts),
                }
                stats = {name: measure(fn, runs, warmup) for name, fn in searches.items()}
                for name in searches:
                    speedup = ""
                    if name == "trie" and stats["trie"]["avg_us"]:
                        speedup = round(stats["linear"]["avg_us"] / stats["trie"]["avg_us"], 4)
                    walk = trie.nodes_visited(prefix) if name == "trie" and scenario != "fuzzy" else ""
                    rows.append({
                        "size": size, "scenario": scenario, "prefix": prefix,
                        "prefix_len": len(prefix), "matches": matches,
                        "limit": "all" if limit is None else limit,
                        "approach": name, **stats[name], "speedup": speedup,
                        "prefix_walk_nodes": walk,
                        **cost,
                    })
    finally:
        gc.enable()
    return rows


def run_info() -> dict:
    return {"python": platform.python_version(), "os": platform.platform(),
            "date": datetime.now(timezone.utc).isoformat(timespec="seconds")}


def write_csv(rows: list[dict], path: Path, info: dict) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=[*rows[0], *info])
        writer.writeheader()
        writer.writerows({**row, **info} for row in rows)


def pairs(rows: list[dict], scenario: str, prefix: str) -> list[tuple[dict, dict]]:
    """(trie_row, linear_row) per size for limit=10."""
    picked = [r for r in rows if r["scenario"] == scenario
              and r["prefix"] == prefix and r["limit"] == 10]
    trie = {r["size"]: r for r in picked if r["approach"] == "trie"}
    linear = {r["size"]: r for r in picked if r["approach"] == "linear"}
    return [(trie[s], linear[s]) for s in sorted(trie) if s in linear]


def plot(rows: list[dict], scenario: str, prefix: str, path: Path) -> bool:
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ModuleNotFoundError:
        print("Note: skipping charts (matplotlib not installed).")
        return False

    fig, ax = plt.subplots(figsize=(9, 5.5))
    plotted_any = False
    for approach in ("trie", "linear"):
        points = [(r["size"], r["avg_us"]) for r in rows
                  if r["approach"] == approach and r["scenario"] == scenario
                  and r["prefix"] == prefix and r["limit"] == 10]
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
    low, high = ax.get_ylim()
    ax.set_yticks([m * 10 ** e for e in range(-1, 8) for m in (1, 2, 5)
                   if low <= m * 10 ** e <= high])
    ax.set_xlabel("Dictionary size (entries)")
    ax.set_ylabel("Average latency (microseconds)")
    ax.set_title(f"SearchSmart: Trie vs linear scan ({LABELS[scenario]}, "
                 f"prefix '{prefix}', limit=10)")
    ax.grid(True, alpha=0.25)
    ax.legend()
    fig.tight_layout()
    fig.savefig(path, dpi=160)
    plt.close(fig)
    return True


def print_summary(rows: list[dict], scenario: str, prefix: str) -> None:
    print(f"\n[{scenario}] {LABELS[scenario]}, limit=10, prefix '{prefix}'")
    print(f"{'size':>9} {'matches':>8} {'trie us':>10} {'linear us':>10} {'speed-up':>9} "
          f"{'build ms':>9} {'memory':>7}")
    for trie, linear in pairs(rows, scenario, prefix):
        print(f"{trie['size']:>9,} {trie['matches']:>8,} {trie['avg_us']:>10.2f} "
              f"{linear['avg_us']:>10.2f} {trie['speedup']:>8.2f}x "
              f"{trie['build_ms']:>9.1f} {trie['trie_bytes'] / trie['list_bytes']:>6.1f}x")
    print("memory = Trie bytes / list bytes. All prefixes and limits are in results.csv.")


def write_summary(rows: list[dict], args, path: Path, info: dict) -> None:
    out = [
        "# SearchSmart benchmark results", "",
        "> Measurements are machine- and dataset-dependent. "
        "Re-run `python benchmark/run.py` locally before quoting them.", "",
        f"Generated {info['date']} with Python {info['python']}.", "",
    ]
    first = args.scenarios[0]
    for scenario in args.scenarios:
        prefix = chart_prefix(args, scenario)
        data = pairs(rows, scenario, prefix)
        out += [f"## Latency: {LABELS[scenario]} (limit=10, prefix `{prefix}`)", ""]
        if not data:
            out += ["No data.", ""]
            continue
        out += ["| Size | Matches | Trie (us) | Linear (us) | Speed-up |",
                "|---:|---:|---:|---:|---:|"]
        for trie, linear in data:
            out.append(f"| {trie['size']:,} | {trie['matches']:,} | {trie['avg_us']:.3f} | "
                       f"{linear['avg_us']:.3f} | {trie['speedup']:.2f}x |")
        trie, linear = data[-1]
        verdict = "faster" if trie["speedup"] >= 1 else "slower"
        out += ["", f"At {trie['size']:,} products the Trie averages `{trie['avg_us']:.3f} us` "
                    f"against `{linear['avg_us']:.3f} us` for the linear scan: "
                    f"`{trie['speedup']:.2f}x` ({verdict}).", ""]

    cost_rows = [t for t, _ in pairs(rows, first, chart_prefix(args, first))]
    out += ["## Build and memory cost", "",
            "| Size | Build (ms) | Trie nodes | Nodes/word | List bytes | Trie bytes | Memory ratio |",
            "|---:|---:|---:|---:|---:|---:|---:|"]
    for r in cost_rows:
        out.append(f"| {r['size']:,} | {r['build_ms']:.3f} | {r['trie_nodes']:,} | "
                   f"{r['trie_nodes'] / r['size']:.2f} | {r['list_bytes']:,} | "
                   f"{r['trie_bytes']:,} | {r['trie_bytes'] / r['list_bytes']:.2f}x |")
    out += ["", "## Notes", "",
            "- **alpha**: Trie walks to the prefix node and stops after `limit` results: `O(P + K)`.",
            "- **freq**: the Trie must visit the whole subtree under the prefix before it can rank, "
            "so short prefixes with many matches lose most of the early-stop advantage.",
            "- **fuzzy**: only runs when the exact prefix has no match. The Trie explores nodes within "
            "1 edit; the linear scan tests every word. Typo prefixes are listed in `--typos`.",
            "- Popularity scores are deterministic pseudo-random values (seed 7), not real ratings.",
            "- Linear scan: `O(N * L)` to check every word, plus sorting the matches.",
            "- Trie and linear results are compared for every scenario before timing starts.", ""]
    path.write_text("\n".join(out), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", type=Path, default=ROOT / "data" / "products.json")
    parser.add_argument("--out", type=Path, default=ROOT / "benchmark" / "results")
    parser.add_argument("--sizes", type=int, nargs="+")
    parser.add_argument("--prefixes", nargs="+", default=list(PREFIXES))
    parser.add_argument("--typos", nargs="+", default=list(TYPO_PREFIXES),
                        help="misspelled prefixes for the fuzzy scenario")
    parser.add_argument("--scenarios", nargs="+", choices=list(SCENARIOS),
                        default=list(SCENARIOS))
    parser.add_argument("--runs", type=int)
    parser.add_argument("--warmup", type=int)
    parser.add_argument("--heavy-runs", type=int,
                        help="runs for the slower freq and fuzzy scenarios")
    parser.add_argument("--quick", action="store_true",
                        help="30 runs and 5 warmups, for a fast check")
    args = parser.parse_args()

    args.sizes = args.sizes or list(SIZES)
    args.runs = args.runs if args.runs is not None else (30 if args.quick else 1000)
    args.warmup = args.warmup if args.warmup is not None else (5 if args.quick else 200)
    args.heavy_runs = (args.heavy_runs if args.heavy_runs is not None
                       else (10 if args.quick else 100))
    args.large_runs = 10 if args.quick else 200
    if args.runs < 1 or args.heavy_runs < 1 or args.warmup < 0 or min(args.sizes) < 1:
        parser.error("--runs, --heavy-runs and --sizes must be at least 1, --warmup at least 0")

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
    info = run_info()
    write_csv(rows, args.out / "results.csv", info)
    write_summary(rows, args, args.out / "summary.md", info)

    charts = []
    for scenario in args.scenarios:
        name = "chart.png" if scenario == "alpha" else f"chart_{scenario}.png"
        if plot(rows, scenario, chart_prefix(args, scenario), args.out / name):
            charts.append(name)
        print_summary(rows, scenario, chart_prefix(args, scenario))

    saved = ", ".join(["results.csv", "summary.md", *charts])
    print(f"\nSaved {saved} to {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())