import { formatPrice, getPriceNumber } from "./ProductCard.jsx";

export default function CartDrawer({ items, onRemove, onClear, onClose }) {
  const total = items.reduce((sum, name) => sum + getPriceNumber(name), 0);

  return (
    <div className="cart-backdrop" onClick={onClose} role="presentation">
      <aside
        className="cart-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <div className="cart-drawer-head">
          <h2>Cart ({items.length})</h2>
          <button type="button" className="clear-btn" onClick={onClose}>
            Close
          </button>
        </div>

        {items.length === 0 ? (
          <p className="cart-empty">Your cart is empty. Add products from the store!</p>
        ) : (
          <>
            <ul className="cart-items">
              {items.map((name) => (
                <li key={name} className="cart-item">
                  <div className="cart-item-info">
                    <span className="cart-item-name">{name}</span>
                    <span className="cart-item-price">{formatPrice(getPriceNumber(name))}</span>
                  </div>
                  <button
                    type="button"
                    className="cart-remove-btn"
                    onClick={() => onRemove(name)}
                    aria-label={`Remove ${name}`}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>

            <div className="cart-drawer-foot">
              <div className="cart-total">
                <span>Total</span>
                <strong>{formatPrice(total)}</strong>
              </div>
              <button type="button" className="clear-btn" onClick={onClear}>
                Clear cart
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
