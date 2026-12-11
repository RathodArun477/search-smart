# SearchSmart benchmark results

> Measurements are machine- and dataset-dependent. Re-run locally before quoting them.

## Latency (limit=10, medium prefixes)

| Size | Prefix | Trie (us) | Linear (us) | Speed-up |
|---:|---|---:|---:|---:|
| 1,000 | `sam` | 31.447 | 25.840 | 0.82x |
| 10,000 | `sam` | 25.560 | 324.153 | 12.68x |

## Build and memory cost

| Size | Build (ms) | Trie nodes | Nodes/word | List bytes | Trie bytes | Memory ratio |
|---:|---:|---:|---:|---:|---:|---:|
| 1,000 | 4.221 | 9,592 | 9.59 | 8,056 | 2,107,056 | 261.55x |
| 10,000 | 25.033 | 20,334 | 2.03 | 80,056 | 3,609,392 | 45.09x |

## Resume-ready result

At 10,000 words, prefix `samsu`: Trie average 13.217 us, 18.33x faster than the full linear scan (limit=10).

## Complexity

- Trie prefix walk and result collection: `O(P + K)` (with traversal overhead for emitted matches).
- Full linear scan: `O(N · L)` for checking all words, plus sorting matching results.
- Correctness is checked before timing; reported measurements are not hard-coded.
