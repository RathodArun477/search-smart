import { PixelSprite } from "./PixelSprite.jsx";

const CATEGORY_STYLE = {
  "Electronics": { label: "Electronics", sprite: "tech", tone: "tone-blue" },
  "Home & Kitchen": { label: "Home & Kitchen", sprite: "kitchen", tone: "tone-amber" },
  "Apparel & Fashion": { label: "Apparel & Fashion", sprite: "fashion", tone: "tone-pink" },
  "Beauty & Personal Care": { label: "Beauty & Care", sprite: "beauty", tone: "tone-lilac" },
  "Grocery & Gourmet": { label: "Grocery & Gourmet", sprite: "grocery", tone: "tone-green" },
  "Sports & Outdoors": { label: "Sports & Outdoors", sprite: "sport", tone: "tone-blue" },
  "Office & Books": { label: "Office & Books", sprite: "office", tone: "tone-pink" },
  "Toys & Baby Care": { label: "Toys & Baby Care", sprite: "toys", tone: "tone-amber" },
};

export function getCategoryStyle(category) {
  return CATEGORY_STYLE[category] || {
    label: category || "General",
    sprite: "all",
    tone: "tone-blue",
  };
}

export function getPriceNumber(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 10000;
  }
  const dollars = 12 + (hash % 140);
  const cents = hash % 2 === 0 ? 0.99 : 0.49;
  return dollars + cents;
}

export function formatPrice(amount) {
  return `$${Number(amount).toFixed(2)}`;
}

function getDeterministicRating(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 17 + name.charCodeAt(i)) % 100;
  }
  return (4.0 + (hash % 10) * 0.1).toFixed(1);
}

export function HighlightedText({ text, prefix }) {
  if (!prefix || !text.startsWith(prefix)) {
    return <span>{text}</span>;
  }
  return (
    <span>
      <mark className="prefix-match">{text.slice(0, prefix.length)}</mark>
      {text.slice(prefix.length)}
    </span>
  );
}

export default function ProductCard({
  name,
  category,
  price,
  rating,
  highlightPrefix,
  onAddToCart,
  inCart,
}) {
  const catStyle = getCategoryStyle(category);
  const resolvedPrice = price ?? getPriceNumber(name);
  const resolvedRating = rating != null ? Number(rating).toFixed(1) : getDeterministicRating(name);

  return (
    <article className="product-card">
      <div className={`product-thumb ${catStyle.tone}`}>
        <PixelSprite name={catStyle.sprite} size={64} />
        <span className="category-tag">{catStyle.label}</span>
      </div>

      <div className="product-body">
        <h3 className="product-title">
          <HighlightedText text={name} prefix={highlightPrefix} />
        </h3>
        <div className="product-meta">
          <span className="product-price">{formatPrice(resolvedPrice)}</span>
          <span className="product-rating">★ {resolvedRating}</span>
        </div>
        <button
          type="button"
          className={`cart-btn ${inCart ? "added" : ""}`}
          onClick={() => onAddToCart({ name, category: catStyle.label, price: resolvedPrice })}
        >
          {inCart ? "✓ Added" : "Add to cart"}
        </button>
      </div>
    </article>
  );
}
