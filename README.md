# SearchSmart

Prefix autocomplete engine and comparison tool built with **FastAPI**, **React (Vite)**, and a custom **Trie** vs. **Linear Scan** implementation in Python.

## Project Structure

```text
SearchSmart/
├── backend/
│   ├── app/            # FastAPI entrypoint (main.py) and Pydantic schemas
│   ├── core/           # Trie, LinearScan, and dataset loader
│   ├── routes/         # /health, /stats, /suggest, /compare endpoints
│   ├── tests/          # Core algorithm and API tests
│   └── requirements.txt
├── benchmark/          # Scaling benchmark runner and generated CSV/PNG outputs
├── data/               # Product/word dataset (products.json)
├── frontend/           # React + Vite UI
└── pytest.ini
```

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

From the repository root (with `venv` activated):
```bash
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
Outputs are saved to `benchmark/results/results.csv` and `benchmark/results/chart.png`.

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check (`{"status": "ok"}`) |
| `GET` | `/stats` | Dictionary word count, Trie node count, and startup build time |
| `GET` | `/categories` | E-commerce category counts and verified sample prefixes |
| `GET` | `/products` | Paginated catalog browsing by category (`?category=all&offset=0&limit=12`) |
| `GET` | `/suggest` | Prefix suggestions (`?q=...&mode=trie\|linear&category=all&limit=10`) |
| `GET` | `/compare` | Side-by-side Trie vs. Linear Scan results, timings, and parity check |
| `GET` | `/benchmark/scaling` | Precomputed scaling benchmark points from `benchmark/results/results.csv` |
| `GET` | `/benchmark/live` | Live server latency and nodes-visited comparison |
