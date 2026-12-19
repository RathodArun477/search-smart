# SearchSmart: Day-to-Day Progress

SearchSmart is a prefix search project that compares a Trie with a naive linear search.

## Day 1: 10 December 2026

- Understood the problem
- Studied the Trie algorithm
- Implemented linear search (naive approach)
- Implemented the Trie

## Day 2: 11 December 2026

- Created the benchmark
- Completed API integration

## Day 3: 12 December 2026

- Built the React + Vite pixel-art e-commerce storefront, autocomplete dropdown, cart drawer, and Benchmarks view
- Expanded the product vocabulary to 25,000 items with category-based catalog support (`/categories`, `/products`) and refreshed benchmarks
- Configured single-server deployment (FastAPI serving `frontend/dist` and same-origin production API calls)
- Organized storefront and benchmark screenshots in `docs/screenshots/` and updated `README.md` with complexity table, benchmark results, screenshots, and deployment instructions

## Day 4: 19 December 2026

- Added popularity/frequency ranking (`sort="alpha" | "freq"`) to `Trie`, `LinearScan`, and `/suggest` + `/compare` endpoints, seeded from product ratings
- Added 1-edit-distance typo/fuzzy fallback (`fuzzy=true`, `fuzzyUsed`) to `Trie` and `LinearScan` with full parity
- Optimized `backend/tests/test_api.py` with a module-scoped `TestClient` fixture (55/55 tests passing in ~1.9s) and split `requirements-dev.txt`
- Wired `A–Z` / `Top Rated` toggle, `Typo fallback (1 edit)` badge, and `localStorage` cart persistence in the React UI

## Summary

| Date | Work completed |
|---|---|
| 10-12-26 | Problem understanding, Trie study, linear search, Trie implementation |
| 11-12-26 | Benchmark, API integration |
| 12-12-26 | React storefront UI, 25k product catalog & categories, single-server deployment, screenshots & README |
| 19-12-26 | Frequency ranking, 1-edit typo fallback, fast API test suite, dev requirements, UI sort toggle & persistent cart |
