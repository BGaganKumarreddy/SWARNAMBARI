import { useState } from 'react';
import { Link } from 'react-router';
import { getCollectionTitle } from '../../data/collections';
import { formatPrice, getProductImages } from '../../data/products';
import type { CartItemStatus, ResolvedCartItem } from '../../utils/cart';
import './CartItemRow.css';

interface CartItemRowProps {
  item: ResolvedCartItem;
  isQaPreview: boolean;
  onUpdateQuantity: (productId: string, nextQuantity: number) => void;
  onRequestRemove: (
    productId: string,
    triggerEl: HTMLButtonElement | null,
  ) => void;
}

function getStatusNote(status: CartItemStatus): string | null {
  if (status === 'out-of-stock') return 'Out of Stock';
  if (status === 'unavailable') return 'Availability on Request';
  if (status === 'missing') return 'No longer in active catalogue';
  return null;
}

export function CartItemRow({
  item,
  isQaPreview,
  onUpdateQuantity,
  onRequestRemove,
}: CartItemRowProps) {
  const [erroredUrl, setErroredUrl] = useState<string | null>(null);
  const previewSuffix = isQaPreview ? '?preview=qa' : '';
  const product = item.product;

  if (!product || item.status === 'missing') {
    return (
      <article className="cart-item cart-item--missing">
        <div className="cart-item__media">
          <div
            className="cart-item__placeholder"
            role="img"
            aria-label="Unavailable item"
          >
            <span className="cart-item__placeholder-label">Unavailable</span>
          </div>
        </div>

        <div className="cart-item__content">
          <div className="cart-item__header">
            <div>
              <p className="cart-item__category">Unavailable item</p>
              <h2 className="cart-item__name">Product ID: {item.productId}</h2>
              <p className="cart-item__status cart-item__status--warn">
                {getStatusNote('missing')}
              </p>
            </div>
          </div>

          <div className="cart-item__footer">
            <span className="cart-item__qty-readonly">
              Qty: {item.quantity}
            </span>
            <button
              type="button"
              className="cart-item__remove"
              aria-label={`Remove unavailable item ${item.productId} from bag`}
              onClick={(e) => onRequestRemove(item.productId, e.currentTarget)}
            >
              Remove
            </button>
          </div>
        </div>
      </article>
    );
  }

  const images = getProductImages(product);
  const primaryImage = images[0];
  const showImage = Boolean(primaryImage) && erroredUrl !== primaryImage.url;
  const categoryLabel = product.category
    ? getCollectionTitle(product.category)
    : null;
  const productHref =
    product.href ?? `/products/${product.id}${previewSuffix}`;
  const statusNote = getStatusNote(item.status);
  const isAvailable = item.status === 'available';

  return (
    <article className="cart-item">
      <Link
        to={productHref}
        className="cart-item__media"
        aria-label={product.name}
      >
        {showImage && primaryImage ? (
          <img
            src={primaryImage.url}
            alt={primaryImage.alt ?? product.name}
            className="cart-item__image"
            onError={() => setErroredUrl(primaryImage.url)}
          />
        ) : (
          <div
            className="cart-item__placeholder"
            role="img"
            aria-label={`${product.name} — photography coming soon`}
          >
            <span className="cart-item__placeholder-label">
              {categoryLabel ?? 'Saree'}
            </span>
          </div>
        )}
      </Link>

      <div className="cart-item__content">
        <div className="cart-item__header">
          <div className="cart-item__meta">
            {categoryLabel && (
              <p className="cart-item__category">{categoryLabel}</p>
            )}
            <h2 className="cart-item__name">
              <Link to={productHref} className="cart-item__name-link">
                {product.name}
              </Link>
            </h2>
            {product.sku && (
              <p className="cart-item__sku">SKU: {product.sku}</p>
            )}
            <p className="cart-item__unit-price">
              {formatPrice(product.price)}
            </p>
            {statusNote ? (
              <p className="cart-item__status cart-item__status--warn">
                {statusNote}
              </p>
            ) : (
              <p className="cart-item__status cart-item__status--ok">In Stock</p>
            )}
          </div>

          <p className="cart-item__subtotal">
            {item.lineSubtotal !== null ? formatPrice(item.lineSubtotal) : '—'}
          </p>
        </div>

        <div className="cart-item__footer">
          <div
            className="cart-item__stepper"
            aria-label={`Quantity for ${product.name}`}
          >
            <button
              type="button"
              className="cart-item__step-btn"
              aria-label={`Decrease quantity of ${product.name}`}
              disabled={item.quantity <= 1}
              onClick={() =>
                onUpdateQuantity(item.productId, item.quantity - 1)
              }
            >
              −
            </button>
            <span className="cart-item__qty" aria-live="polite">
              {item.quantity}
            </span>
            <button
              type="button"
              className="cart-item__step-btn"
              aria-label={`Increase quantity of ${product.name}`}
              disabled={
                !isAvailable ||
                (typeof product.stockQuantity === 'number' &&
                  item.quantity >= product.stockQuantity)
              }
              onClick={() =>
                onUpdateQuantity(item.productId, item.quantity + 1)
              }
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="cart-item__remove"
            aria-label={`Remove ${product.name} from bag`}
            onClick={(e) => onRequestRemove(item.productId, e.currentTarget)}
          >
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}
