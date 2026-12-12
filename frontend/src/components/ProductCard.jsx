import { PixelSprite } from "./PixelSprite.jsx";

function getCategoryInfo(name) {
  const n = name.toLowerCase();
  if (/(coffee|espresso|air fryer|blender|toaster|kettle|cooker|vacuum|purifier|filter|skillet|knife|mug|thermostat)/.test(n)) {
    return { label: "Home & Kitchen", sprite: "kitchen", tone: "tone-amber" };
  }
  if (/(shoes|sneakers|hoodie|jacket|backpack|duffel|yoga|bottle|tennis|helmet|fitness|cap|socks|watch|gloves|poles)/.test(n)) {
    return { label: "Apparel & Sports", sprite: "sport", tone: "tone-green" };
  }
  if (/(notebook|pen|lamp|monitor arm|cable|card reader|drawing|ring light|shredder|sleeve|wrist|organizer|whiteboard)/.test(n)) {
    return { label: "Office", sprite: "office", tone: "tone-pink" };
  }
  return { label: "Electronics", sprite: "tech", tone: "tone-blue" };
}

export function getPriceNumber(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 10000;
  }
  const dollars = 19 + (hash % 280);
  const cents = hash % 2 === 0 ? 0.99 : 0;
  return dollars + cents;
}

export function formatPrice(amount) {
  return `$${amount.toFixed(2)}`;
}

function getDeterministicRating(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 17 + name.charCodeAt(i)) % 100;
  }
  return (4.1 + (hash % 9) * 0.1).toFixed(1);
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

export default function ProductCard({ name, highlightPrefix, onAddToCart, inCart }) {
  const category = getCategoryInfo(name);
  const price = formatPrice(getPriceNumber(name));
  const rating = getDeterministicRating(name);

  return (
    <article className="product-card">
      <div className={`product-thumb ${category.tone}`}>
        <PixelSprite name={category.sprite} size={64} />
        <span className="category-tag">{category.label}</span>
      </div>

      <div className="product-body">
        <h3 className="product-title">
          <HighlightedText text={name} prefix={highlightPrefix} />
        </h3>
        <div className="product-meta">
          <span className="product-price">{price}</span>
          <span className="product-rating">★ {rating}</span>
        </div>
        <button
          type="button"
          className={`cart-btn ${inCart ? "added" : ""}`}
          onClick={() => onAddToCart(name)}
        >
          {inCart ? "✓ Added" : "Add to cart"}
        </button>
      </div>
    </article>
  );
}
