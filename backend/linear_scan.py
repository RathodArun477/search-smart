def linear_search(words, prefix, limit=10):
    matches = [w for w in words if w.startswith(prefix)]
    matches.sort()
    return matches if limit is None else matches[:limit]