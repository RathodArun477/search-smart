import heapq
from typing import Literal

SortOrder = Literal["alpha", "freq"]


class TrieNode:
    __slots__ = ("children", "is_end", "freq")

    def __init__(self):
        self.children: dict[str, "TrieNode"] = {}
        self.is_end = False
        self.freq = 0


class Trie:
    def __init__(self):
        self.root = TrieNode()
        self.size = 0          # number of words
        self._nodes = 0        # number of nodes, root not counted

    def insert(self, word: str, freq: int = 1) -> None:
        node = self.root
        for ch in word:
            child = node.children.get(ch)
            if child is None:
                child = TrieNode()
                node.children[ch] = child
                self._nodes += 1
            node = child
        if not node.is_end:
            node.is_end = True
            self.size += 1
        node.freq += freq

    def _find(self, prefix: str) -> TrieNode | None:
        node = self.root
        for ch in prefix:
            node = node.children.get(ch)
            if node is None:
                return None
        return node

    def node_count(self) -> int:
        return self._nodes

    def nodes_visited(self, prefix: str) -> int:
        node, steps = self.root, 0
        for ch in prefix:
            node = node.children.get(ch)
            if node is None:
                return steps
            steps += 1
        return steps

    def search(
        self,
        prefix: str,
        limit: int | None = 10,
        sort: SortOrder = "alpha",
    ) -> list[str]:
        """Return up to `limit` matching words ordered alphabetically or by frequency."""
        node = self._find(prefix)
        if node is None:
            return []

        if sort == "alpha":
            out: list[str] = []
            stack = [(node, prefix)]
            while stack:
                n, path = stack.pop()
                if n.is_end:
                    out.append(path)
                    if limit is not None and len(out) >= limit:
                        break
                for ch in sorted(n.children, reverse=True):  # reversed, so the smallest pops first
                    stack.append((n.children[ch], path + ch))
            return out

        matches: list[tuple[int, str]] = []
        stack = [(node, prefix)]
        while stack:
            n, path = stack.pop()
            if n.is_end:
                matches.append((n.freq, path))
            for ch, child in n.children.items():
                stack.append((child, path + ch))

        key = lambda item: (-item[0], item[1])
        ranked = sorted(matches, key=key) if limit is None else heapq.nsmallest(limit, matches, key=key)
        return [path for _, path in ranked]