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

    def bump_freq(self, word: str, delta: int = 1) -> int | None:
        """Increment frequency for an existing word; return new freq or None if missing."""
        node = self._find(word)
        if node is None or not node.is_end:
            return None
        node.freq += delta
        return node.freq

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

    def _fuzzy_prefix_nodes(self, prefix: str) -> list[tuple[TrieNode, str]]:
        """Find all Trie nodes reachable within 1 edit (insert/delete/substitute) of `prefix`."""
        target_len = len(prefix)
        results: list[tuple[TrieNode, str]] = []
        stack: list[tuple[TrieNode, str, int, int]] = [(self.root, "", 0, 0)]

        while stack:
            node, path, idx, edits = stack.pop()
            if idx == target_len:
                results.append((node, path))
                continue

            ch = prefix[idx]
            exact_child = node.children.get(ch)
            if exact_child is not None:
                stack.append((exact_child, path + ch, idx + 1, edits))

            if edits == 0:
                stack.append((node, path, idx + 1, 1))
                for edge_ch, child in node.children.items():
                    stack.append((child, path + edge_ch, idx, 1))
                    if edge_ch != ch:
                        stack.append((child, path + edge_ch, idx + 1, 1))

        return results

    def _collect_subtree(self, node: TrieNode, prefix: str, out: dict[str, int]) -> None:
        stack = [(node, prefix)]
        while stack:
            n, path = stack.pop()
            if n.is_end and path not in out:
                out[path] = n.freq
            for ch, child in n.children.items():
                stack.append((child, path + ch))

    def search(
        self,
        prefix: str,
        limit: int | None = 10,
        sort: SortOrder = "alpha",
        fuzzy: bool = False,
    ) -> list[str]:
        """Return up to `limit` matching words ordered alphabetically or by frequency."""
        node = self._find(prefix)
        if node is None:
            if not fuzzy or len(prefix) < 2:
                return []
            found: dict[str, int] = {}
            for f_node, f_path in self._fuzzy_prefix_nodes(prefix):
                self._collect_subtree(f_node, f_path, found)
            if not found:
                return []
            items = [(freq, word) for word, freq in found.items()]
            key = (lambda item: (-item[0], item[1])) if sort == "freq" else (lambda item: item[1])
            ranked = sorted(items, key=key) if limit is None else heapq.nsmallest(limit, items, key=key)
            return [word for _, word in ranked]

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