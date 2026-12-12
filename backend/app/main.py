from contextlib import asynccontextmanager
from pathlib import Path
from time import perf_counter

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.load_words import load_words
from routes import benchmark_router, health_router, search_router
from core.trie import Trie

BASE_DIR = Path(__file__).resolve().parent.parent.parent
PRODUCTS_PATH = BASE_DIR / "data" / "products.json"
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    start = perf_counter()
    words = load_words(PRODUCTS_PATH)

    trie = Trie()
    for word in words:
        trie.insert(word)

    app.state.trie = trie
    app.state.words = words
    app.state.build_time_ms = round((perf_counter() - start) * 1000, 4)

    print(f"Loaded {len(words)} products in {app.state.build_time_ms} ms")
    print(f"Trie nodes: {trie.node_count()}")

    yield

    app.state.trie = None
    app.state.words = None
    app.state.build_time_ms = 0.0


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
app.include_router(benchmark_router)
