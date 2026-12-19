from typing import Literal

SortOrder = Literal["alpha", "freq"]


def linear_search(
    words,
    prefix: str,
    limit: int | None = 10,
    sort: SortOrder = "alpha",
    freqs: dict[str, int] | None = None,
):
    """Function form of the same algorithm, for tests/benchmarks that pass a plain list.

    Returns up to `limit` distinct words starting with `prefix`
    (limit=None returns all), ordered alphabetically or by frequency.
    """
    matches = {word for word in words if word.startswith(prefix)}
    if sort == "freq":
        freq_map = freqs or {}
        result = sorted(matches, key=lambda w: (-freq_map.get(w, 1), w))
    else:
        result = sorted(matches)
    return result if limit is None else result[:limit]


class LinearScan:
    """Naive baseline with the SAME interface as Trie.

    insert / search / node_count / nodes_visited / size behave like the Trie's,
    so benchmark and API code can swap one for the other. Only the core
    algorithm differs: the Trie walks to the prefix node; this scans every word.
    """

    def __init__(self):
        self._words: list[str] = []        # distinct words, in insertion order
        self._freq: dict[str, int] = {}    # word -> frequency (used to avoid duplicates)
        self.size = 0                      # number of words

    def insert(self, word: str, freq: int = 1) -> None:
        if word not in self._freq:         # same as Trie: a word is stored only once
            self._freq[word] = 0
            self._words.append(word)
            self.size += 1
        self._freq[word] += freq

    def node_count(self) -> int:
        """Storage units. A Trie has one per character node; here it is one per word."""
        return self.size

    def nodes_visited(self, prefix: str) -> int:
        """Words examined per query. Always all n, because there is no shortcut."""
        return self.size

    def search(
        self,
        prefix: str,
        limit: int | None = 10,
        sort: SortOrder = "alpha",
    ) -> list[str]:
        """Return matching words, identical to Trie.search.

        Cannot stop early: it must look at every word before it knows
        which ones rank highest.
        """
        return linear_search(self._words, prefix, limit, sort=sort, freqs=self._freq)
