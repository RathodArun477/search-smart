# SearchSmart benchmark results

> Measurements are machine- and dataset-dependent. Re-run `python benchmark/run.py` locally before quoting them.

Generated 2026-12-20T11:37:51+00:00 with Python 3.14.4.

## Latency: A-Z prefix search (limit=10, prefix `s`)

| Size | Matches | Trie (us) | Linear (us) | Speed-up |
|---:|---:|---:|---:|---:|
| 100 | 12 | 108.128 | 3.272 | 0.03x |
| 500 | 44 | 100.616 | 13.245 | 0.13x |
| 1,000 | 85 | 97.013 | 26.971 | 0.28x |
| 5,000 | 466 | 89.693 | 206.072 | 2.30x |
| 10,000 | 938 | 91.046 | 397.152 | 4.36x |
| 25,000 | 2,371 | 101.600 | 945.181 | 9.30x |

At 25,000 products the Trie averages `101.600 us` against `945.181 us` for the linear scan: `9.30x` (faster).

## Latency: frequency-ranked prefix search (limit=10, prefix `s`)

| Size | Matches | Trie (us) | Linear (us) | Speed-up |
|---:|---:|---:|---:|---:|
| 100 | 12 | 117.119 | 4.918 | 0.04x |
| 500 | 44 | 367.596 | 18.687 | 0.05x |
| 1,000 | 85 | 653.134 | 38.227 | 0.06x |
| 5,000 | 466 | 3309.487 | 265.584 | 0.08x |
| 10,000 | 938 | 6755.396 | 529.442 | 0.08x |
| 25,000 | 2,371 | 14801.462 | 1513.319 | 0.10x |

At 25,000 products the Trie averages `14801.462 us` against `1513.319 us` for the linear scan: `0.10x` (slower).

## Latency: typo (1-edit) fallback search (limit=10, prefix `nke`)

| Size | Matches | Trie (us) | Linear (us) | Speed-up |
|---:|---:|---:|---:|---:|
| 100 | 1 | 20.769 | 118.322 | 5.70x |
| 500 | 4 | 55.107 | 498.676 | 9.05x |
| 1,000 | 8 | 78.176 | 998.150 | 12.77x |
| 5,000 | 62 | 519.995 | 5292.391 | 10.18x |
| 10,000 | 112 | 834.420 | 9751.172 | 11.69x |
| 25,000 | 287 | 1989.555 | 24507.936 | 12.32x |

At 25,000 products the Trie averages `1989.555 us` against `24507.936 us` for the linear scan: `12.32x` (faster).

## Build and memory cost

| Size | Build (ms) | Trie nodes | Nodes/word | List bytes | Trie bytes | Memory ratio |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 5.598 | 3,546 | 35.46 | 8,763 | 840,344 | 95.90x |
| 500 | 8.874 | 17,566 | 35.13 | 43,624 | 4,160,144 | 95.36x |
| 1,000 | 12.262 | 33,797 | 33.80 | 87,006 | 7,998,152 | 91.93x |
| 5,000 | 288.174 | 158,660 | 31.73 | 434,251 | 37,512,848 | 86.39x |
| 10,000 | 169.516 | 308,045 | 30.80 | 872,496 | 72,794,480 | 83.43x |
| 25,000 | 595.983 | 726,606 | 29.06 | 2,191,015 | 171,549,200 | 78.30x |

## Notes

- **alpha**: Trie walks to the prefix node and stops after `limit` results: `O(P + K)`.
- **freq**: the Trie must visit the whole subtree under the prefix before it can rank, so short prefixes with many matches lose most of the early-stop advantage.
- **fuzzy**: only runs when the exact prefix has no match. The Trie explores nodes within 1 edit; the linear scan tests every word. Typo prefixes are listed in `--typos`.
- Popularity scores are deterministic pseudo-random values (seed 7), not real ratings.
- Linear scan: `O(N * L)` to check every word, plus sorting the matches.
- Trie and linear results are compared for every scenario before timing starts.
