import { formatPrice } from '../../data/products';
import type { CartSummaryData } from '../../utils/cart';
import './CartSummary.css';

interface CartSummaryProps {
  summary: CartSummaryData;
}

export function CartSummary({ summary }: CartSummaryProps) {
  return (
    <aside className="cart-summary" aria-label="Order summary">
      <h2 className="cart-summary__title">Order Summary</h2>

      <dl className="cart-summary__rows">
        <div className="cart-summary__row">
          <dt>Unique sarees</dt>
          <dd>{summary.uniqueCount}</dd>
        </div>
        <div className="cart-summary__row">
          <dt>Total quantity</dt>
          <dd>{summary.totalQuantity}</dd>
        </div>
        <div className="cart-summary__row cart-summary__row--subtotal">
          <dt>
            Subtotal ({summary.purchasableQuantity}{' '}
            {summary.purchasableQuantity === 1 ? 'item' : 'items'})
          </dt>
          <dd>{formatPrice(summary.subtotal)}</dd>
        </div>
        <div className="cart-summary__row">
          <dt>Shipping</dt>
          <dd className="cart-summary__muted">Calculated at checkout.</dd>
        </div>
        <div className="cart-summary__row cart-summary__row--total">
          <dt>Order total</dt>
          <dd className="cart-summary__muted">Calculated at checkout.</dd>
        </div>
      </dl>

      {summary.hasUnavailableItems && (
        <p className="cart-summary__warning" role="status">
          Unavailable items are excluded from the subtotal. Please remove
          unavailable sarees before proceeding.
        </p>
      )}

      <button type="button" disabled className="cart-summary__checkout">
        Checkout — Coming Soon
      </button>
      <p className="cart-summary__note">
        Online checkout is not active yet. Prices, stock availability, and
        shipping will be verified authoritatively at checkout.
      </p>
    </aside>
  );
}
