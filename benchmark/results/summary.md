# SearchSmart benchmark results

> Measurements are machine- and dataset-dependent. Re-run `python benchmark/run.py` locally before quoting them.

## Latency (limit=10, prefix `s`)

| Size | Prefix | Trie (us) | Linear (us) | Speed-up |
|---:|---|---:|---:|---:|
| 1,000 | `s` | 112.345 | 30.149 | 0.27x |
| 10,000 | `s` | 97.468 | 453.223 | 4.65x |
| 25,000 | `s` | 122.579 | 1191.426 | 9.72x |

## Build and memory cost

| Size | Build (ms) | Trie nodes | Nodes/word | List bytes | Trie bytes | Memory ratio |
|---:|---:|---:|---:|---:|---:|---:|
| 1,000 | 12.411 | 33,797 | 33.80 | 87,006 | 7,998,152 | 91.93x |
| 10,000 | 149.408 | 308,045 | 30.80 | 872,496 | 72,794,480 | 83.43x |
| 25,000 | 421.717 | 726,606 | 29.06 | 2,191,015 | 171,549,200 | 78.30x |

## Highlighted result

At 25,000 e-commerce products, prefix `s` (`limit=10`): Trie average `122.579 us`, `9.72x` faster than the full linear scan (`1191.426 us`).

## Complexity

- Trie prefix walk and result collection: `O(P + K)` (with traversal overhead for emitted matches).
- Full linear scan: `O(N · L)` for checking all words, plus sorting matching results.
- Correctness is checked before timing; reported measurements are not hard-coded.
