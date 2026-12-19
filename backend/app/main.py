from contextlib import asynccontextmanager
from pathlib import Path
from time import perf_counter

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from core.catalog import build_showcase, fallback_rating, pick_sample_prefixes
from core.load_words import load_catalog, load_words
from core.trie import Trie
from routes import benchmark_router, catalog_router, health_router, search_router

BASE_DIR = Path(__file__).resolve().parent.parent.parent
PRODUCTS_PATH = BASE_DIR / "data" / "products.json"
CATALOG_PATH = BASE_DIR / "data" / "catalog.json"
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    start = perf_counter()
    words = load_words(PRODUCTS_PATH)
    catalog = load_catalog(CATALOG_PATH)

    catalog_items = catalog.get("items", {})
    freqs: dict[str, int] = {}

    trie = Trie()
    for word in words:
        meta = catalog_items.get(word) or {}
        rating = float(meta["rating"]) if meta.get("rating") is not None else fallback_rating(word)
        weight = max(1, round(rating * 10))
        freqs[word] = weight
        trie.insert(word, freq=weight)

    build_time_ms = round((perf_counter() - start) * 1000, 4)

    raw_categories = catalog.get("categories", [])
    category_words: dict[str, list[str]] = {}
    category_tries: dict[str, Trie] = {}
    category_lookup: dict[str, str] = {}

    for cat in raw_categories:
        name = cat["name"]
        cat_id = cat["id"]
        category_words[name] = []
        category_tries[name] = Trie()
        category_lookup[name.lower()] = name
        category_lookup[cat_id.lower()] = name

    for word in words:
        cat_name = (catalog_items.get(word) or {}).get("category")
        if cat_name and cat_name in category_tries:
            category_words[cat_name].append(word)
            category_tries[cat_name].insert(word, freq=freqs[word])

    categories = [
        {"id": cat["id"], "name": cat["name"], "count": len(category_words[cat["name"]])}
        for cat in raw_categories
        if category_words.get(cat["name"])
    ]
    category_order = [c["name"] for c in categories]

    app.state.trie = trie
    app.state.words = words
    app.state.freqs = freqs
    app.state.build_time_ms = build_time_ms
    app.state.catalog_items = catalog_items
    app.state.catalog_source = catalog.get("source", "")
    app.state.categories = categories
    app.state.category_lookup = category_lookup
    app.state.category_words = category_words
    app.state.category_tries = category_tries
    app.state.showcase_products = build_showcase(category_order, category_words)
    app.state.sample_prefixes = pick_sample_prefixes(words)

    print(f"Loaded {len(words)} products across {len(categories)} categories in {build_time_ms} ms")
    print(f"Trie nodes: {trie.node_count()}")

    yield

    app.state.trie = None
    app.state.words = None
    app.state.freqs = {}
    app.state.build_time_ms = 0.0
    app.state.catalog_items = {}
    app.state.catalog_source = ""
    app.state.categories = []
    app.state.category_lookup = {}
    app.state.category_words = {}
    app.state.category_tries = {}
    app.state.showcase_products = []
    app.state.sample_prefixes = []


app = FastAPI(title="SearchSmart API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(search_router)
app.include_router(catalog_router)
app.include_router(benchmark_router)

if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
