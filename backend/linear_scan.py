def linear_search(words, prefix, limit=10):
    """
    Returns up to `limit` alphabetical, distinct words starting with `prefix`
    (limit=None returns all). Scans every word; no early exit.
    """
    matches = set()
    for word in words:                 # visits all n words
        if word.startswith(prefix):    # compares up to L characters
            matches.add(word)
    result = sorted(matches)
    return result if limit is None else result[:limit]


class LinearScan:

    def __init__(self):
        self._words: list[str] = []        # distinct words, in insertion order
        self._freq: dict[str, int] = {}    # word -> frequency (used to avoid duplicates)
        self.size = 0                      # number of words

    def insert(self, word: str, freq: int = 1) -> None:
        if word not in self._freq:         #  a word is stored only once
            self._freq[word] = 0
            self._words.append(word)
            self.size += 1
        self._freq[word] += freq

    def node_count(self) -> int:
        """Storage units : one per word."""
        return self.size

    def nodes_visited(self, prefix: str) -> int:
        """Words examined per query. Always all n, because there is no shortcut."""
        return self.size

    def search(self, prefix: str, limit: int | None = 10) -> list[str]:
        """Alphabetical ordered results.

        Cannot stop early: it must look at every word before it knows
        which ones come first alphabetically.
        """
        return linear_search(self._words, prefix, limit)
