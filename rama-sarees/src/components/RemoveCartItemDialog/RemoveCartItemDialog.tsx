import { useEffect, useRef, useState } from 'react';
import { getCollectionTitle } from '../../data/collections';
import { getProductImages } from '../../data/products';
import type { ResolvedCartItem } from '../../utils/cart';
import './RemoveCartItemDialog.css';

interface RemoveCartItemDialogProps {
  item: ResolvedCartItem | null;
  open: boolean;
  onKeep: () => void;
  onConfirmRemove: (productId: string) => void;
  onExited: () => void;
}

export function RemoveCartItemDialog({
  item,
  open,
  onKeep,
  onConfirmRemove,
  onExited,
}: RemoveCartItemDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const keepBtnRef = useRef<HTMLButtonElement>(null);
  const [erroredUrl, setErroredUrl] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && item) {
      if (!dialog.open) {
        dialog.showModal();
        keepBtnRef.current?.focus({ preventScroll: true });
      }

      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [open, item]);

  const product = item?.product;
  const isMissing = !product || item?.status === 'missing';

  const images = product ? getProductImages(product) : [];
  const primaryImage = images[0];
  const showImage = Boolean(primaryImage) && erroredUrl !== primaryImage.url;
  const categoryLabel = product?.category
    ? getCollectionTitle(product.category)
    : null;

  return (
    <dialog
      ref={dialogRef}
      className="remove-dialog"
      aria-labelledby="remove-dialog-title"
      aria-describedby={item ? 'remove-dialog-item' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onKeep();
      }}
      onClose={onExited}
      onClick={(e) => {
        if (e.target === dialogRef.current) onKeep();
      }}
    >
      {item && (
        <div className="remove-dialog__panel">
          <div className="remove-dialog__handle" aria-hidden="true" />

          <h2 id="remove-dialog-title" className="remove-dialog__title">
            Remove this saree from your bag?
          </h2>

          <div id="remove-dialog-item" className="remove-dialog__item">
            <div className="remove-dialog__media">
              {!isMissing && showImage && primaryImage ? (
                <img
                  src={primaryImage.url}
                  alt={primaryImage.alt ?? product.name}
                  className="remove-dialog__image"
                  onError={() => setErroredUrl(primaryImage.url)}
                />
              ) : (
                <div
                  className="remove-dialog__placeholder"
                  role="img"
                  aria-label={
                    isMissing
                      ? 'Unavailable item'
                      : `${product.name} — photography coming soon`
                  }
                >
                  <span className="remove-dialog__placeholder-label">
                    {isMissing ? 'Unavailable' : (categoryLabel ?? 'Saree')}
                  </span>
                </div>
              )}
            </div>

            <div className="remove-dialog__details">
              {isMissing ? (
                <>
                  <p className="remove-dialog__eyebrow">Unavailable item</p>
                  <p className="remove-dialog__name">
                    Product ID: {item.productId}
                  </p>
                </>
              ) : (
                <>
                  {categoryLabel && (
                    <p className="remove-dialog__eyebrow">{categoryLabel}</p>
                  )}
                  <p className="remove-dialog__name">{product.name}</p>
                  {product.sku && (
                    <p className="remove-dialog__meta">SKU: {product.sku}</p>
                  )}
                </>
              )}
              <p className="remove-dialog__meta">Quantity: {item.quantity}</p>
            </div>
          </div>

          <div className="remove-dialog__actions">
            <button
              ref={keepBtnRef}
              type="button"
              className="remove-dialog__btn remove-dialog__btn--keep"
              onClick={onKeep}
            >
              Keep in Bag
            </button>
            <button
              type="button"
              className="remove-dialog__btn remove-dialog__btn--remove"
              onClick={() => onConfirmRemove(item.productId)}
            >
              Remove
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
