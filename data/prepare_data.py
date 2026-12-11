"""Generate a clean, deduplicated catalog of realistic e-commerce product names.

Run from the repository root:
    python data/prepare_data.py
Writes sorted, lowercase, unique product names to data/products.json.
"""
from __future__ import annotations

import json
import random
from pathlib import Path

OUT_PATH = Path(__file__).resolve().parent / "products.json"
TARGET_COUNT = 12_500

CATALOG = {
    "electronics": {
        "brands": [
            "sony", "samsung", "anker", "logitech", "belkin", "lenovo",
            "asus", "dell", "hp", "apple", "bose", "jbl", "philips",
            "sandisk", "crucial", "tp-link", "netgear", "razer", "corsair",
        ],
        "adjectives": [
            "wireless", "compact", "portable", "ultra-slim", "pro", "smart",
            "fast-charging", "ergonomic", "foldable", "noise-canceling",
            "waterproof", "bluetooth", "usb-c", "mechanical", "curved",
        ],
        "items": [
            "headphones", "earbuds", "speaker", "mouse", "keyboard",
            "monitor", "laptop stand", "webcam", "power bank", "charger",
            "ssd", "flash drive", "router", "smartwatch", "tablet",
            "controller", "microphone", "docking station", "hdmi cable",
            "computer desk", "converter", "cooling pad", "headset",
        ],
        "variants": [
            "pro", "plus", "mini", "max", "lite", "se", "gen 2", "gen 3",
            "2026", "black", "silver", "white", "graphite",
            "128gb", "256gb", "512gb", "1tb",
        ],
    },
    "home_kitchen": {
        "brands": [
            "breville", "cuisinart", "kitchenaid", "ninja", "oxo",
            "instant", "keurig", "vitamix", "dyson", "shark", "irobot",
            "simplehuman", "lodge", "pyrex", "thermos", "brita",
        ],
        "adjectives": [
            "stainless steel", "compact", "ceramic", "nonstick", "digital",
            "insulated", "programmable", "cordless", "heavy-duty", "glass",
            "bamboo", "cast iron", "mini", "electric", "automatic",
        ],
        "items": [
            "coffee maker", "espresso machine", "air fryer", "blender",
            "toaster", "kettle", "food processor", "rice cooker",
            "vacuum cleaner", "air purifier", "water filter", "skillet",
            "cutting board", "knife set", "storage container", "travel mug",
            "french press", "slow cooker", "hand mixer", "thermostat",
        ],
        "variants": [
            "pro", "plus", "mini", "max", "deluxe", "edition", "2026",
            "black", "silver", "white", "stainless", "2-pack", "3-pack",
        ],
    },
    "apparel_sports": {
        "brands": [
            "nike", "adidas", "puma", "under armour", "new balance",
            "asics", "columbia", "patagonia", "north face", "reebok",
            "garmin", "fitbit", "yeti", "hydro flask", "wilson",
        ],
        "adjectives": [
            "breathable", "lightweight", "waterproof", "compression",
            "thermal", "running", "training", "insulated", "cotton",
            "seamless", "reflective", "adjustable", "padded", "classic",
        ],
        "items": [
            "running shoes", "sneakers", "hoodie", "windbreaker", "backpack",
            "duffel bag", "yoga mat", "water bottle", "tennis racket",
            "cycling helmet", "fitness tracker", "baseball cap", "socks",
            "sports watch", "gym gloves", "trekking poles", "rain jacket",
        ],
        "variants": [
            "pro", "plus", "lite", "se", "edition", "2026",
            "black", "white", "navy", "graphite", "2-pack", "3-pack",
        ],
    },
    "office_accessories": {
        "brands": [
            "moleskine", "pilot", "sharpie", "fellowes", "ergotron",
            "satechi", "ugreen", "elgato", "keychron", "wacom",
        ],
        "adjectives": [
            "magnetic", "adjustable", "compact", "matte black", "aluminum",
            "retractable", "hardcover", "desk", "dual-monitor", "led",
        ],
        "items": [
            "notebook", "gel pen", "desk lamp", "monitor arm", "cable tray",
            "card reader", "drawing tablet", "ring light", "shredder",
            "laptop sleeve", "wrist rest", "organizer", "whiteboard",
        ],
        "variants": [
            "pro", "plus", "mini", "edition", "2026",
            "black", "silver", "white", "graphite", "2-pack", "3-pack",
        ],
    },
}


def generate_products(target: int = TARGET_COUNT) -> list[str]:
    candidates: set[str] = set()

    for group in CATALOG.values():
        brands = group["brands"]
        adjectives = group["adjectives"]
        items = group["items"]
        variants = group["variants"]

        for item in items:
            candidates.add(item)
            for adj in adjectives:
                candidates.add(f"{adj} {item}")
            for brand in brands:
                candidates.add(f"{brand} {item}")
                for adj in adjectives:
                    candidates.add(f"{brand} {adj} {item}")
                    for variant in variants:
                        candidates.add(f"{brand} {adj} {item} {variant}")

    rng = random.Random(42)
    pool = sorted(candidates)
    if len(pool) > target:
        pool = sorted(rng.sample(pool, target))
    return pool


def main() -> int:
    products = generate_products(TARGET_COUNT)
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(products, f, indent=2)
    print(f"Wrote {len(products):,} unique product names to {OUT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
