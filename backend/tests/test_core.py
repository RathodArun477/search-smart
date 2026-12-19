import pytest
from cases import CASES, VISIT_CASES
from core.linear_scan import LinearScan, linear_search
from core.trie import Trie

IDS = [c[0] for c in CASES]

def build(words):
    t = Trie()
    for w in words:
        t.insert(w)
    return t

@pytest.mark.parametrize("name,words,prefix,limit,expected", CASES, ids=IDS)
def test_linear(name, words, prefix, limit, expected):
    assert linear_search(sorted(set(words)), prefix, limit) == expected

@pytest.mark.parametrize("name,words,prefix,limit,expected", CASES, ids=IDS)
def test_trie(name, words, prefix, limit, expected):
    assert build(words).search(prefix, limit) == expected

@pytest.mark.parametrize("name,words,prefix,limit,expected", CASES, ids=IDS)
def test_both_match(name, words, prefix, limit, expected):
    ws = sorted(set(words))
    assert build(ws).search(prefix, limit) == linear_search(ws, prefix, limit)

def test_duplicate_insert_changes_nothing():
    t = build(["cat", "car"])
    nodes, size = t.node_count(), t.size
    t.insert("cat")
    assert (t.node_count(), t.size) == (nodes, size)

def test_node_count_shared_prefixes():
    # c, a, t, r, and the t under r: shared prefixes are stored once
    assert build(["cat", "car", "cart"]).node_count() == 5

@pytest.mark.parametrize("words,prefix,expected", VISIT_CASES)
def test_nodes_visited(words, prefix, expected):
    assert build(words).nodes_visited(prefix) == expected

def test_nodes_visited_does_not_grow_with_dictionary():
    small = build(["dat"])
    big = build([f"w{i}" for i in range(5000)] + ["dat"])
    assert small.nodes_visited("dat") == big.nodes_visited("dat") == 3


def test_frequency_ranking_and_parity():
    items = [("cat", 2), ("car", 10), ("cart", 10), ("cap", 5)]
    trie = Trie()
    scan = LinearScan()
    for word, freq in items:
        trie.insert(word, freq=freq)
        scan.insert(word, freq=freq)

    # Top 3 by frequency (10 ties broken alphabetically: car before cart)
    expected = ["car", "cart", "cap"]
    assert trie.search("ca", limit=3, sort="freq") == expected
    assert scan.search("ca", limit=3, sort="freq") == expected

    # Default alphabetical order remains unchanged
    assert trie.search("ca", limit=3) == ["cap", "car", "cart"]
    assert scan.search("ca", limit=3) == ["cap", "car", "cart"]


@pytest.mark.parametrize("typo", ["somy", "sonny", "sny"])
def test_fuzzy_fallback_and_parity(typo):
    words = ["sony headphones", "sony speaker", "samsung tv", "apple watch"]
    trie = build(words)
    scan = LinearScan()
    for w in words:
        scan.insert(w)

    # Exact search misses
    assert trie.search(typo, limit=5, fuzzy=False) == []
    assert scan.search(typo, limit=5, fuzzy=False) == []

    # Fuzzy fallback finds 1-edit prefix matches identically
    expected = ["sony headphones", "sony speaker"]
    assert trie.search(typo, limit=5, fuzzy=True) == expected
    assert scan.search(typo, limit=5, fuzzy=True) == expected