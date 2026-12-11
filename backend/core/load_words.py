import json
from pathlib import Path


def load_words(path: str | Path) -> list[str]:
    """Read a JSON list of product names.
    Returns lowercase, stripped, deduplicated names, sorted alphabetically."""
    with open(path, encoding="utf-8") as f:
        raw = json.load(f)
    cleaned = {w.strip().lower() for w in raw if isinstance(w, str) and w.strip()}
    return sorted(cleaned)