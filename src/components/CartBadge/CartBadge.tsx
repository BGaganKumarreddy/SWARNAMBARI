import { Link } from 'react-router';
import { useCart } from '../../hooks/useCart';
import './CartBadge.css';

interface CartBadgeProps {
  onNavigate?: () => void;
}

export function CartBadge({ onNavigate }: CartBadgeProps) {
  const { summary, isQaPreview } = useCart();
  const count = summary.totalQuantity;

  const ariaLabel =
    count === 0
      ? 'Shopping bag, empty'
      : `Shopping bag, ${count} ${count === 1 ? 'item' : 'items'}`;

  return (
    <Link
      to={isQaPreview ? '/cart?preview=qa' : '/cart'}
      className="cart-badge"
      aria-label={ariaLabel}
      onClick={onNavigate}
    >
      <svg
        className="cart-badge__icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M6 7h12l1 13H5L6 7z" />
        <path d="M9 7V6a3 3 0 0 1 6 0v1" />
      </svg>
      {count > 0 && (
        <span className="cart-badge__count" aria-hidden="true">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
