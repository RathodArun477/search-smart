"""Curate a clean, number-free 25,000-item e-commerce catalog with real categories.

Sources (public Kaggle mirrors & McAuley Lab Amazon Reviews 2023):
  - Kaggle Flipkart Products (flipkart_com-ecommerce_sample.csv)
  - Kaggle BigBasket Entire Product List (BigBasket Products.csv)
  - Kaggle Myntra Fashion Products Catalog (myntra_products_catalog.csv)
  - Amazon Reviews 2023 Metadata (McAuley-Lab/Amazon-Reviews-2023)

Run from repository root:
  python data/prepare_data.py --source-dir <path-to-raw-files>
  python data/prepare_data.py --verify
"""
from __future__ import annotations

import argparse
import csv
import json
import random
import re
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent
PRODUCTS_PATH = DATA_DIR / "products.json"
CATALOG_PATH = DATA_DIR / "catalog.json"
TARGET_COUNT = 25_000

CATEGORIES: list[tuple[str, str, int]] = [
    ("apparel_fashion", "Apparel & Fashion", 4000),
    ("home_kitchen", "Home & Kitchen", 3500),
    ("grocery_gourmet", "Grocery & Gourmet", 3200),
    ("electronics", "Electronics", 3100),
    ("beauty_care", "Beauty & Personal Care", 3000),
    ("sports_outdoors", "Sports & Outdoors", 2800),
    ("office_books", "Office & Books", 2800),
    ("toys_baby", "Toys & Baby Care", 2600),
]

FLIPKART_MAP = {
    "Clothing": "Apparel & Fashion",
    "Footwear": "Apparel & Fashion",
    "Jewellery": "Apparel & Fashion",
    "Watches": "Apparel & Fashion",
    "Bags, Wallets & Belts": "Apparel & Fashion",
    "Sunglasses": "Apparel & Fashion",
    "Eyewear": "Apparel & Fashion",
    "Mobiles & Accessories": "Electronics",
    "Computers": "Electronics",
    "Cameras & Accessories": "Electronics",
    "Gaming": "Electronics",
    "Home Entertainment": "Electronics",
    "Health & Personal Care Appliances": "Electronics",
    "Home Furnishing": "Home & Kitchen",
    "Kitchen & Dining": "Home & Kitchen",
    "Home Decor & Festive Needs": "Home & Kitchen",
    "Furniture": "Home & Kitchen",
    "Home Improvement": "Home & Kitchen",
    "Home & Kitchen": "Home & Kitchen",
    "Household Supplies": "Home & Kitchen",
    "Beauty and Personal Care": "Beauty & Personal Care",
    "Pens & Stationery": "Office & Books",
    "eBooks": "Office & Books",
    "Sports & Fitness": "Sports & Outdoors",
    "Toys & School Supplies": "Toys & Baby Care",
    "Baby Care": "Toys & Baby Care",
}

BIGBASKET_MAP = {
    "Beauty & Hygiene": "Beauty & Personal Care",
    "Gourmet & World Food": "Grocery & Gourmet",
    "Snacks & Branded Foods": "Grocery & Gourmet",
    "Foodgrains, Oil & Masala": "Grocery & Gourmet",
    "Beverages": "Grocery & Gourmet",
    "Bakery, Cakes & Dairy": "Grocery & Gourmet",
    "Fruits & Vegetables": "Grocery & Gourmet",
    "Eggs, Meat & Fish": "Grocery & Gourmet",
    "Kitchen, Garden & Pets": "Home & Kitchen",
    "Cleaning & Household": "Home & Kitchen",
    "Baby Care": "Toys & Baby Care",
}

AMAZON_FILES = [
    ("Electronics", "amz_meta_Electronics_clean.jsonl"),
    ("Electronics", "amz_meta_Electronics.jsonl"),
    ("Home & Kitchen", "amz_meta_Home_and_Kitchen.jsonl"),
    ("Office & Books", "amz_meta_Office_Products.jsonl"),
    ("Sports & Outdoors", "amz_meta_Sports_and_Outdoors.jsonl"),
    ("Toys & Baby Care", "amz_meta_Toys_and_Games.jsonl"),
    ("Office & Books", "amz_meta_Books.jsonl"),
    ("Apparel & Fashion", "amz_meta_Clothing_Shoes_and_Jewelry.jsonl"),
    ("Beauty & Personal Care", "amz_meta_All_Beauty.jsonl"),
]

STOP_TITLES = {"brand new", "combo pack", "gift set", "free shipping", "assorted colors"}


def normalize_name(raw: str | None) -> str:
    text = (raw or "").strip().lower()
    text = text.replace("&amp;", "&")
    text = re.sub(r"\s+", " ", text)
    return text.strip(" .,-:;")


def is_valid_product(name: str) -> bool:
    if not name or len(name) < 5 or len(name) > 68:
        return False
    if len(name.split()) < 2:
        return False
    if re.search(r"\d", name):
        return False
    if not name.isascii():
        return False
    if not re.match(r"^[a-z]", name):
        return False
    if re.search(r"[|\\/_@#^*~<>={}\[\]\"]", name):
        return False
    if name.count(",") > 1:
        return False
    if "&quot;" in name or "&lt;" in name or "&gt;" in name:
        return False
    if name in STOP_TITLES:
        return False
    return True


def parse_price(raw, currency: str = "USD") -> float | None:
    if raw is None or raw == "":
        return None
    try:
        val = float(str(raw).replace("$", "").replace(",", "").strip())
        if val <= 0:
            return None
        if currency == "INR":
            val /= 83.0
        return round(min(max(val, 2.99), 999.99), 2)
    except ValueError:
        return None


def parse_rating(raw) -> float | None:
    if raw is None or raw == "":
        return None
    try:
        val = float(str(raw).strip())
        if 1.0 <= val <= 5.0:
            return round(val, 1)
    except ValueError:
        pass
    return None


def fallback_price(name: str) -> float:
    h = 0
    for ch in name:
        h = (h * 31 + ord(ch)) % 10_000
    return round(12 + (h % 140) + (0.99 if h % 2 == 0 else 0.49), 2)


def fallback_rating(name: str) -> float:
    h = 0
    for ch in name:
        h = (h * 17 + ord(ch)) % 100
    return round(4.0 + (h % 10) * 0.1, 1)


def collect_pools(source_dir: Path) -> dict[str, dict[str, tuple[float | None, float | None]]]:
    csv.field_size_limit(10_000_000)
    pools: dict[str, dict[str, tuple[float | None, float | None]]] = {
        name: {} for _, name, _ in CATEGORIES
    }

    def put(category: str, raw_name: str | None, price: float | None, rating: float | None) -> None:
        name = normalize_name(raw_name)
        if not is_valid_product(name):
            return
        if name not in pools[category]:
            pools[category][name] = (price, rating)

    fk_path = source_dir / "flipkart.csv"
    if fk_path.exists():
        with fk_path.open("r", encoding="utf-8", errors="replace", newline="") as f:
            for row in csv.DictReader(f):
                tree = row.get("product_category_tree") or ""
                if ">>" not in tree:
                    continue
                try:
                    root = json.loads(tree)[0].split(">>")[0].strip()
                except Exception:
                    continue
                cat = FLIPKART_MAP.get(root)
                if cat:
                    put(
                        cat,
                        row.get("product_name"),
                        parse_price(row.get("discounted_price") or row.get("retail_price"), "INR"),
                        parse_rating(row.get("product_rating") or row.get("overall_rating")),
                    )

    bb_path = source_dir / "bigbasket.csv"
    if bb_path.exists():
        with bb_path.open("r", encoding="utf-8", errors="replace", newline="") as f:
            for row in csv.DictReader(f):
                cat = BIGBASKET_MAP.get((row.get("category") or "").strip())
                if cat:
                    put(
                        cat,
                        row.get("product"),
                        parse_price(row.get("sale_price") or row.get("market_price"), "INR"),
                        parse_rating(row.get("rating")),
                    )

    myntra_path = source_dir / "myntra.csv"
    if myntra_path.exists():
        with myntra_path.open("r", encoding="utf-8", errors="replace", newline="") as f:
            for row in csv.DictReader(f):
                put(
                    "Apparel & Fashion",
                    row.get("ProductName"),
                    parse_price(row.get("Price (INR)"), "INR"),
                    None,
                )

    for cat, fname in AMAZON_FILES:
        fpath = source_dir / fname
        if not fpath.exists():
            continue
        with fpath.open("r", encoding="utf-8") as f:
            for line in f:
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                put(
                    cat,
                    obj.get("title"),
                    parse_price(obj.get("price"), "USD"),
                    parse_rating(obj.get("average_rating")),
                )

    return pools


def build_catalog(source_dir: Path) -> tuple[list[str], dict]:
    pools = collect_pools(source_dir)
    rng = random.Random(42)
    used: set[str] = set()
    items: dict[str, dict] = {}
    category_meta: list[dict] = []

    for cat_id, cat_name, quota in CATEGORIES:
        available = sorted(
            ((name, meta) for name, meta in pools[cat_name].items() if name not in used),
            key=lambda kv: (kv[1][0] is None, kv[0]),
        )
        if len(available) < quota:
            raise RuntimeError(
                f"Category {cat_name!r} only has {len(available)} clean entries, expected at least {quota}."
            )
        with_price = [kv for kv in available if kv[1][0] is not None]
        no_price = [kv for kv in available if kv[1][0] is None]
        if len(with_price) >= quota:
            chosen = rng.sample(with_price, quota)
        else:
            chosen = list(with_price) + rng.sample(no_price, quota - len(with_price))

        for name, (price, rating) in chosen:
            used.add(name)
            items[name] = {
                "category": cat_name,
                "price": price if price is not None else fallback_price(name),
                "rating": rating if rating is not None else fallback_rating(name),
            }
        category_meta.append({"id": cat_id, "name": cat_name, "count": len(chosen)})

    products = sorted(items.keys())
    ordered_items = {name: items[name] for name in products}
    catalog = {
        "source": "Kaggle (Flipkart, BigBasket, Myntra) & Amazon Reviews 2023",
        "totalProducts": len(products),
        "categories": category_meta,
        "items": ordered_items,
    }
    return products, catalog


def verify_outputs() -> int:
    products = json.loads(PRODUCTS_PATH.read_text(encoding="utf-8"))
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    items = catalog.get("items", {})

    assert isinstance(products, list), "products.json must be a JSON array"
    assert len(products) == TARGET_COUNT, f"Expected {TARGET_COUNT} products, got {len(products)}"
    assert len(set(products)) == TARGET_COUNT, "Duplicate product names found"
    assert products == sorted(products), "products.json must be sorted alphabetically"
    assert all(isinstance(p, str) and p == p.strip().lower() and p for p in products), "Invalid string entry"
    assert not any(re.search(r"\d", p) for p in products), "Found numeric digit in products.json"
    assert set(items.keys()) == set(products), "Mismatch between products.json and catalog.json items"

    print(
        f"Verified {len(products):,} unique digit-free e-commerce products across "
        f"{len(catalog['categories'])} categories."
    )
    for c in catalog["categories"]:
        print(f"  - {c['name']}: {c['count']:,}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--source-dir", type=Path, help="Directory with raw Kaggle/Amazon dataset files")
    parser.add_argument("--verify", action="store_true", help="Verify existing products.json and catalog.json")
    args = parser.parse_args()

    if args.verify:
        return verify_outputs()

    if not args.source_dir:
        parser.error("Provide --source-dir <dir> to generate dataset, or --verify to validate outputs.")

    products, catalog = build_catalog(args.source_dir)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with PRODUCTS_PATH.open("w", encoding="utf-8") as f:
        json.dump(products, f, indent=2)
    with CATALOG_PATH.open("w", encoding="utf-8") as f:
        json.dump(catalog, f, separators=(",", ":"))
    print(f"Wrote {len(products):,} products to {PRODUCTS_PATH}")
    print(f"Wrote catalog metadata to {CATALOG_PATH} ({CATALOG_PATH.stat().st_size / 1024:.1f} KB)")
    return verify_outputs()


if __name__ == "__main__":
    raise SystemExit(main())
