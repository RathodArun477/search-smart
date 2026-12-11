# SearchSmart: remaining tasks

Deadline: Sun 13 Dec 2026. Last updated: Fri 11 Dec 2026.

## Done

- [x] Trie, linear scan, and shared tests (passing)
- [x] FastAPI app with startup loading, `/health`, `/stats`, `/suggest`, `/compare`

## Phase 2: finish the API

- [x] Add CORS middleware (allow `http://localhost:5173`)
- [x] Change `"OK"` to `"ok"` in `/health`
- [x] Decide `/stats` key names (`wordCount`, `trieNodes` in the contract)
- [ ] Optional: `test_api.py` using FastAPI `TestClient`

## Data (do first, everything depends on it)

- [ ] Pick a product dataset (Kaggle) and check its license
- [ ] Write `data/prepare_data.py`: clean, lowercase, deduplicate, sort into `products.json`
- [ ] Get 10,000+ unique names
- [ ] Write `data/README.md` with source and license
- [ ] Build a larger list (100k to 370k) for the scaling test, if needed

## Phase 3: benchmark (required)

- [ ] `measure()` timing helper
- [ ] `verify_correctness` (Trie and linear scan return identical results)
- [ ] Latency at sizes 1k, 10k, 100k, 370k
- [ ] Prefix lengths 1, 2, 3, 5, 8, plus a miss prefix
- [ ] Capped (limit 10) vs uncapped results
- [ ] Build time, node count, and memory
- [ ] Nodes visited per prefix
- [ ] Write `latency.csv`, `build.csv`, `nodes_visited.csv`
- [ ] Scaling chart (`scaling.png`)
- [ ] `summary.md` with the numbers for the resume bullet
- [ ] Run three times and check the results agree

## Phase 4: UI (React)

- [ ] Set up React with Vite
- [ ] Search box with debounce (about 100 to 150 ms)
- [ ] Cancel stale requests so slow responses do not overwrite newer ones
- [ ] Results list with the matched prefix highlighted
- [ ] Trie vs linear toggle or a `/compare` panel with both timings
- [ ] Connect to the real API

## Phase 5: README, deployment, demo

- [ ] Deployment (build React and serve from FastAPI, or deploy separately)
- [ ] `README.md`: problem, approach, complexity table, how to run, benchmark results
- [ ] Resume bullet with real numbers
- [ ] Demo script
- [ ] Backup screen recording
- [ ] Interview prep: the three brief questions, dict vs array children, ranking
- [ ] Final check from a fresh clone

## Schedule

| When | Focus |
|---|---|
| Fri afternoon | CORS, dataset, `products.json` |
| Fri evening | Benchmark script and first results |
| Sat morning | Benchmark at all sizes, chart, `summary.md` |
| Sat afternoon | React UI |
| Sat evening | Deployment, start README |
| Sun morning | README, recording, final check (fixes only) |

## Cut first if time runs short

1. Memory comparisons and extra baselines in the benchmark
2. `test_api.py` and other optional extras
3. Frequency ranking in the UI
4. The `/compare` panel (keep only the mode toggle)

Never cut: the correctness check, the core benchmark numbers, the README results.
