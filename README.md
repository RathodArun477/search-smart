# SearchSmart

An e-commerce prefix autocomplete engine and live algorithm comparator built with **FastAPI**, **React (Vite)**, and a custom **Trie** vs. **Linear Scan** implementation in Python.

SearchSmart indexes **25,000 products** across categories in memory at startup, proves identical output parity between Trie and linear scan, and visualizes the $O(L)$ vs. $O(N)$ latency gap both in the storefront UI and in offline scaling benchmarks.

**Live Site:** https://search-smart.onrender.com/

## Approach & Complexity

| Metric | Trie (`Trie`) | Linear Scan (`LinearScan`) |
|---|---|---|
| **Lookup Time** | $O(L + K)$ — walk prefix of length $L$, DFS until `limit` results | $O(N \cdot L + m \log m)$ — scan all $N$ words, sort matches |
| **Nodes / Words Visited** | $\le L$ on prefix walk (independent of $N$) | Always $N$ (must inspect every word) |
| **Space** | $O(\text{total characters across shared prefixes})$ | $O(N)$ strings |

## Project Structure

```text
SearchSmart/
├── backend/
│   ├── app/            # FastAPI entrypoint (main.py) and Pydantic schemas
│   ├── core/           # Trie, LinearScan, catalog helpers, and dataset loader
│   ├── routes/         # /health, /stats, /categories, /products, /suggest, /compare, /benchmark
│   ├── tests/          # Core algorithm and API tests (58 tests)
│   ├── requirements.txt
│   └── requirements-dev.txt
├── benchmark/          # Scaling benchmark runner and generated CSV/PNG/summary outputs
├── data/               # 25,000-product dataset (products.json, catalog.json, prepare_data.py)
├── docs/screenshots/   # Storefront and benchmark UI screenshots
├── frontend/           # React + Vite pixel-art storefront & Benchmarks view
├── pyrightconfig.json
└── pytest.ini
```

## Architecture

![SearchSmart Architecture Block Diagram](docs/architecture.png)

## Screenshots

### E-Commerce Storefront & Category Browsing
![SearchSmart Storefront](docs/screenshots/storefront.png)

### Live Autocomplete & Prefix Highlighting
![Live Autocomplete](docs/screenshots/autocomplete.png)

### Dictionary-Size Slider (Live Trie vs. Linear Scan)
![Dictionary-Size Slider](docs/screenshots/benchmarks-slider.png)

### Scaling Curve & Live Server Benchmark
![Scaling Benchmark](docs/screenshots/benchmarks-scaling.png)
![Live Server Benchmark](docs/screenshots/benchmarks-live.png)

## Prerequisites

* **Python 3.10+**
* **Node.js 18+** and **npm**

---

## Setup & Run

### 1. Backend Setup

**Linux / macOS:**
```bash
git clone https://github.com/RathodArun477/search-smart.git
cd search-smart
python3 -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/RathodArun477/search-smart.git
cd search-smart
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
```
*(If PowerShell blocks `Activate.ps1`, use Command Prompt with `venv\Scripts\activate.bat`.)*

### 2. Start the Backend Server

Run from `backend/` (works identically on Linux, macOS, and Windows):
```bash
cd backend
uvicorn app.main:app --reload --port 8000
```
API docs will be available at `http://localhost:8000/docs`.

### 3. Start the Frontend (New Terminal)

```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

*(Optional)* To point the frontend at a different backend URL, set `VITE_API_URL` before running Vite.

---

## Running Tests

From the repository root (with `venv` activated, after installing dev dependencies):
```bash
pip install -r backend/requirements-dev.txt
pytest -v
```

---

## Running Benchmarks

From the repository root (with `venv` activated):
```bash
# Quick smoke test
python benchmark/run.py --quick

# Full benchmark
python benchmark/run.py
```
Outputs are saved to `benchmark/results/results.csv`, `summary.md`, `chart.png`, `chart_freq.png`, and `chart_fuzzy.png`.

---

## Benchmark Results

> Measured on 25,000 e-commerce products (`limit=10`). See [benchmark/results/summary.md](benchmark/results/summary.md) for full breakdowns across all sizes.

| Scenario | Prefix | Size | Trie (µs) | Linear (µs) | Speed-up |
|---|---|---:|---:|---:|---:|
| **A–Z (`alpha`)** | `s` | 25,000 | 101.60 | 945.18 | **9.30x** |
| **Top Rated (`freq`)** | `s` | 25,000 | 14,801.46 | 1,513.32 | 0.10x |
| **Typo Fallback (`fuzzy`)** | `nke` | 25,000 | 1,989.56 | 24,507.94 | **12.32x** |

* **Why `alpha` & `fuzzy` win:** In `alpha`, the Trie exits early after 10 results; in `fuzzy`, it explores only 1-edit paths instead of scanning all 25,000 strings.
* **Why `freq` is slower on short prefixes:** Without per-node top-K caching, ranking by frequency must visit the entire subtree under `'s'` (2,371 matches) before picking the top 10.
* **Build & memory at 25,000 products:** `595.98 ms` build time, `726,606` Trie nodes, `78.30x` memory vs. plain list.

![SearchSmart Scaling Chart (A-Z)](benchmark/results/chart.png)
![SearchSmart Scaling Chart (Fuzzy)](benchmark/results/chart_fuzzy.png)

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check (`{"status": "ok"}`) |
| `GET` | `/stats` | Dictionary word count, Trie node count, and startup build time |
| `GET` | `/categories` | E-commerce category counts and verified sample prefixes |
| `GET` | `/products` | Paginated catalog browsing by category (`?category=all&offset=0&limit=12`) |
| `POST` | `/products/select` | Boosts a product's `freq` score on click/cart add (`{"name": "...", "boost": 10}`) |
| `GET` | `/suggest` | Prefix suggestions (`?q=...&mode=trie\|linear&sort=alpha\|freq&fuzzy=true&category=all&limit=10`) |
| `GET` | `/compare` | Side-by-side Trie vs. Linear Scan results, timings, `fuzzyUsed`, and parity check |
| `GET` | `/benchmark/scaling` | Precomputed scaling points (`?scenario=alpha\|freq\|fuzzy`) from `results.csv` |
| `GET` | `/benchmark/live` | Live server latency and nodes-visited comparison (`?scenario=alpha\|freq\|fuzzy`) |
| `GET` | `/benchmark/size` | Live Trie vs. Linear Scan timing on a random `n`-word subset (`?n=5000&prefix=s&scenario=alpha`) |

---

## Deployment (Single Server)

In production, FastAPI serves the built React app (`frontend/dist`) at `/` alongside all API routes:

* **Build Command:**
  ```bash
  pip install -r backend/requirements.txt && cd frontend && npm install && npm run build
  ```
* **Start Command:**
  ```bash
  cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```
