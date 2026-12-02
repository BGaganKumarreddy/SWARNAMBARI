import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CartItemRow } from '../../components/CartItemRow/CartItemRow';
import { CartSummary } from '../../components/CartSummary/CartSummary';
import { DrapeLine } from '../../components/DrapeLine/DrapeLine';
import { RemoveCartItemDialog } from '../../components/RemoveCartItemDialog/RemoveCartItemDialog';
import { BRAND } from '../../data/brand';
import { useCart } from '../../hooks/useCart';
import type { ResolvedCartItem } from '../../utils/cart';
import './CartPage.css';

export function CartPage() {
  const { items, summary, isQaPreview, updateQuantity, removeItem, clearCart } =
    useCart();
  const [confirmClear, setConfirmClear] = useState(false);
  const [removeDialog, setRemoveDialog] = useState<{
    item: ResolvedCartItem;
    open: boolean;
  } | null>(null);
  const removeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const previewSuffix = isQaPreview ? '?preview=qa' : '';

  // Apply noindex,follow on /cart and restore prior metadata on unmount.
  useEffect(() => {
    const prevTitle = document.title;
    document.title = `Shopping Bag — ${BRAND.name}`;

    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    let created = false;
    const prevContent = meta?.getAttribute('content') ?? null;

    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
      created = true;
    }

    meta.setAttribute('content', 'noindex,follow');

    return () => {
      document.title = prevTitle;
      if (created) {
        meta?.remove();
      } else if (meta) {
        if (prevContent !== null) {
          meta.setAttribute('content', prevContent);
        } else {
          meta.removeAttribute('content');
        }
      }
    };
  }, []);

  const handleRequestRemove = useCallback(
    (productId: string, triggerEl: HTMLButtonElement | null) => {
      const targetItem = items.find((item) => item.productId === productId);
      if (!targetItem) return;
      removeTriggerRef.current = triggerEl;
      setRemoveDialog({ item: targetItem, open: true });
    },
    [items],
  );

  const handleDialogExited = useCallback(() => {
    const trigger = removeTriggerRef.current;
    if (trigger && trigger.isConnected) {
      trigger.focus({ preventScroll: true });
    } else {
      headingRef.current?.focus({ preventScroll: true });
    }
    removeTriggerRef.current = null;
  }, []);

  return (
    <section
      className={`cart-page ${items.length === 0 ? 'cart-page--empty' : ''}`}
      aria-labelledby="cart-heading"
    >
      <div className="cart-page__inner container">
        {import.meta.env.DEV && isQaPreview && (
          <div className="cart-page__preview-banner" role="status">
            {BRAND.name} DEVELOPMENT PREVIEW — SAMPLE PRODUCTS, NOT REAL STOCK
          </div>
        )}

        <nav className="cart-page__breadcrumb" aria-label="Breadcrumb">
          <ol className="cart-page__breadcrumb-list">
            <li>
              <Link to="/" className="cart-page__breadcrumb-link">
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="cart-page__breadcrumb-sep">
              /
            </li>
            <li>
              <span aria-current="page" className="cart-page__breadcrumb-current">
                Shopping Bag
              </span>
            </li>
          </ol>
        </nav>

        {items.length === 0 ? (
          <div className="cart-page__empty">
            <div className="cart-page__empty-editorial">
              <DrapeLine className="cart-page__drape-line" />
              <h1
                ref={headingRef}
                id="cart-heading"
                tabIndex={-1}
                className="cart-page__empty-title"
              >
                Your collection awaits.
              </h1>
              <p className="cart-page__empty-copy">
                You haven&apos;t added any sarees yet. Discover thoughtfully
                curated selections for every occasion.
              </p>
              <div className="cart-page__empty-actions">
                <Link
                  to={`/shop${previewSuffix}`}
                  className="cart-page__empty-cta"
                >
                  Explore Sarees
                </Link>
                <Link to="/#collections" className="cart-page__empty-secondary">
                  Browse Collections
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <>
            <header className="cart-page__header">
              <div>
                <p className="cart-page__eyebrow">Your Selection</p>
                <h1
                  ref={headingRef}
                  id="cart-heading"
                  tabIndex={-1}
                  className="cart-page__title"
                >
                  Shopping Bag
                </h1>
                <p className="cart-page__subtitle">
                  {summary.uniqueCount}{' '}
                  {summary.uniqueCount === 1 ? 'saree' : 'sarees'} ·{' '}
                  {summary.totalQuantity}{' '}
                  {summary.totalQuantity === 1 ? 'item' : 'items'}
                </p>
              </div>

              <div className="cart-page__clear-wrap">
                {!confirmClear ? (
                  <button
                    type="button"
                    className="cart-page__clear-btn"
                    onClick={() => setConfirmClear(true)}
                  >
                    Clear Bag
                  </button>
                ) : (
                  <div
                    className="cart-page__clear-confirm"
                    role="group"
                    aria-label="Confirm clear shopping bag"
                  >
                    <button
                      type="button"
                      className="cart-page__clear-cancel-btn"
                      onClick={() => setConfirmClear(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="cart-page__clear-confirm-btn"
                      onClick={() => {
                        clearCart();
                        setRemoveDialog(null);
                        setConfirmClear(false);
                      }}
                    >
                      Clear Bag
                    </button>
                  </div>
                )}
              </div>
            </header>

            <div className="cart-page__layout">
              <div className="cart-page__items">
                {items.map((item) => (
                  <CartItemRow
                    key={item.productId}
                    item={item}
                    isQaPreview={isQaPreview}
                    onUpdateQuantity={updateQuantity}
                    onRequestRemove={handleRequestRemove}
                  />
                ))}
              </div>

              <div className="cart-page__summary-col">
                <CartSummary summary={summary} />
              </div>
            </div>
          </>
        )}
      </div>

      <RemoveCartItemDialog
        item={removeDialog?.item ?? null}
        open={Boolean(removeDialog?.open)}
        onKeep={() =>
          setRemoveDialog((prev) => (prev ? { ...prev, open: false } : null))
        }
        onConfirmRemove={(productId) => {
          removeItem(productId);
          setRemoveDialog((prev) => (prev ? { ...prev, open: false } : null));
        }}
        onExited={handleDialogExited}
      />
    </section>
  );
}
