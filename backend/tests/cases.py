# Each case: (name, dictionary, prefix, limit, expected)
CASES = [
    ("brief_ex1",        ["cat", "car", "cart", "dog", "dot"],             "ca",    None, ["car", "cart", "cat"]),
    ("brief_ex2_app",    ["apple", "app", "application", "apt", "banana"], "app",   None, ["app", "apple", "application"]),
    ("brief_ex2_ap",     ["apple", "app", "application", "apt", "banana"], "ap",    None, ["app", "apple", "application", "apt"]),
    ("exercise_da",      ["data", "date", "day", "dark", "cat"],           "da",    None, ["dark", "data", "date", "day"]),
    ("exercise_dat",     ["data", "date", "day", "dark", "cat"],           "dat",   None, ["data", "date"]),
    ("prefix_is_word",   ["app", "apple"],                                 "app",   None, ["app", "apple"]),
    ("exact_single",     ["apple"],                                        "apple", None, ["apple"]),
    ("no_match",         ["cat", "car"],                                   "zz",    None, []),
    ("longer_than_word", ["cat"],                                          "cats",  None, []),
    ("limit_cuts",       ["ab", "aa", "ac", "ad"],                         "a",     2,    ["aa", "ab"]),
    ("limit_bigger",     ["ab", "aa"],                                     "a",     10,   ["aa", "ab"]),
    ("empty_dictionary", [],                                               "a",     None, []),
]

# Nodes visited on the walk-down: (dictionary, prefix, expected)
VISIT_CASES = [
    (["data", "date", "day", "dark", "cat"], "da",  2),
    (["data", "date", "day", "dark", "cat"], "dat", 3),
    (["cat"], "c", 1),
]