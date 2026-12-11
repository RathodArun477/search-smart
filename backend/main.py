
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI,Request, HTTPException, Query
from typing import Literal


from trie import Trie
from load_words import load_words


BASE_DIR = Path(__file__).resolve().parent.parent
PRODUCTS_PATH = BASE_DIR / "data" / "products.json"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    trie = Trie()

    words = load_words(PRODUCTS_PATH)

    for word in words:
        trie.insert(word)

    app.state.trie = trie
    app.state.words = words

    print(f"Loaded {len(words)} products")
    print(f"Trie nodes: {trie.node_count()}")

    yield

    # Shutdown
    app.state.trie = None
    app.state.words = None


app = FastAPI(lifespan=lifespan)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/stats")
def stats(request: Request):
    trie = request.app.state.trie

    return {
        "words":trie.size,
        "nodes":trie.node_count()
    }


@app.get("/suggest")
def suggest(request: Request,q: str,
            mode: Literal["linear","trie"] = "trie",
            limit: int = Query(default=10, ge=1, le=50)):
    trie = request.app.state.trie
    q = q.strip().lower()

    if not q:
        raise HTTPException(
            status_code = 400,
            detail = "Search query cannot be empty"
        )

    return {
        "list":trie.search(q,limit)
    }