import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ProductGallery } from '../../components/ProductGallery/ProductGallery';
import { ProductGrid } from '../../components/ProductGrid/ProductGrid';
import { WhatsAppAssistance } from '../../components/WhatsAppAssistance/WhatsAppAssistance';
import { BRAND } from '../../data/brand';
import { getCollectionTitle } from '../../data/collections';
import {
  bestsellers,
  catalogueProducts,
  formatPrice,
  getProductImages,
  newArrivals,
  type Product,
  type ProductSpecification,
} from '../../data/products';
import { qaCatalogue } from '../../data/qaCatalogue';
import { useCart } from '../../hooks/useCart';
import { useRevealOnScroll } from '../../hooks/useRevealOnScroll';
import { getRelatedProducts, resolveProductById } from '../../utils/catalogue';
import './ProductDetailPage.css';

interface ProductDetailPageProps {
  onAddToCart?: (product: Product) => void;
}

interface SpecGroup {
  title: string;
  items: ProductSpecification[];
}

function getProductionPool(): Product[] {
  const seen = new Set<string>();
  const combined: Product[] = [];

  for (const item of [...catalogueProducts, ...bestsellers, ...newArrivals]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      combined.push(item);
    }
  }

  return combined;
}

function getAvailabilityLabel(inStock: boolean | undefined): string {
  if (inStock === true) return 'In Stock';
  if (inStock === false) return 'Out of Stock';
  return 'Availability on Request';
}

function getAvailabilityTone(inStock: boolean | undefined): string {
  if (inStock === true) return 'in-stock';
  if (inStock === false) return 'out-of-stock';
  return 'unknown';
}

export function ProductDetailPage({ onAddToCart }: ProductDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { items: cartItems, addItem } = useCart();
  const [quantityState, setQuantityState] = useState<{
    productId: string;
    value: number;
  }>({ productId: id ?? '', value: 1 });
  const [bagFeedback, setBagFeedback] = useState<{
    productId: string;
    ok: boolean;
    message: string;
  } | null>(null);

  const isQaPreview = import.meta.env.DEV && searchParams.get('preview') === 'qa';
  const previewSuffix = isQaPreview ? '?preview=qa' : '';

  const productPool = useMemo(
    () => (isQaPreview ? qaCatalogue : getProductionPool()),
    [isQaPreview],
  );

  const product = useMemo(
    () => resolveProductById(id, productPool),
    [id, productPool],
  );

  const relatedProducts = useMemo(
    () => (product ? getRelatedProducts(product, productPool, 4) : []),
    [product, productPool],
  );

  const [relatedRef, relatedVisible] = useRevealOnScroll<HTMLElement>(
    0.12,
    '0px 0px -12% 0px',
  );

  useEffect(() => {
    const prevTitle = document.title;
    document.title = product ? `${product.name} — ${BRAND.name}` : BRAND.title;
    return () => {
      document.title = prevTitle;
    };
  }, [product]);

  if (!product) {
    return (
      <section
        className="product-not-found"
        aria-labelledby="product-not-found-heading"
      >
        <div className="product-not-found__inner container">
          {isQaPreview && (
            <div className="product-detail__preview-banner" role="status">
              {BRAND.name} DEVELOPMENT PREVIEW — SAMPLE PRODUCTS, NOT REAL STOCK
            </div>
          )}
          <p className="product-not-found__eyebrow">Product Not Found</p>
          <h1
            id="product-not-found-heading"
            className="product-not-found__heading"
          >
            This saree could not be found
          </h1>
          <p className="product-not-found__text">
            The saree you requested may no longer be available or the link may
            be incomplete.
          </p>
          <div className="product-not-found__actions">
            <Link
              to={`/shop${previewSuffix}`}
              className="product-not-found__btn product-not-found__btn--primary"
            >
              Browse Shop
            </Link>
            <Link
              to="/"
              className="product-not-found__btn product-not-found__btn--secondary"
            >
              Return Home
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const categoryLabel = product.category
    ? getCollectionTitle(product.category)
    : null;
  const images = getProductImages(product);
  const availabilityLabel = getAvailabilityLabel(product.inStock);
  const availabilityTone = getAvailabilityTone(product.inStock);

  const specGroups: SpecGroup[] = [
    {
      title: 'Details & Material',
      items: [
        categoryLabel ? { label: 'Category', value: categoryLabel } : null,
        product.fabric ? { label: 'Fabric', value: product.fabric } : null,
        product.colour ? { label: 'Colour', value: product.colour } : null,
        product.occasion
          ? { label: 'Occasion', value: product.occasion }
          : null,
        product.designDetails
          ? { label: 'Design & Border', value: product.designDetails }
          : null,
      ].filter((item): item is ProductSpecification => item !== null),
    },
    {
      title: 'Measurements & Blouse',
      items: [
        product.sareeLength
          ? { label: 'Saree Length', value: product.sareeLength }
          : null,
        product.blousePiece
          ? { label: 'Blouse Piece', value: product.blousePiece }
          : null,
      ].filter((item): item is ProductSpecification => item !== null),
    },
    {
      title: 'Care & Reference',
      items: [
        product.careInstructions
          ? { label: 'Care Instructions', value: product.careInstructions }
          : null,
        product.sku ? { label: 'SKU', value: product.sku } : null,
        { label: 'Availability', value: availabilityLabel },
        ...(product.additionalSpecifications ?? []),
      ].filter((item): item is ProductSpecification => item !== null),
    },
  ].filter((group) => group.items.length > 0);

  const selectedQuantity =
    quantityState.productId === product.id ? quantityState.value : 1;
  const existingInBag =
    cartItems.find((item) => item.productId === product.id)?.quantity ?? 0;
  const remainingStock =
    typeof product.stockQuantity === 'number'
      ? Math.max(0, product.stockQuantity - existingInBag)
      : null;
  const canIncrement =
    product.inStock === true &&
    (remainingStock === null || selectedQuantity < remainingStock);

  const activeFeedback =
    bagFeedback && bagFeedback.productId === product.id ? bagFeedback : null;

  const setSelectedQuantity = (next: number) => {
    const safe = Math.max(1, next);
    setQuantityState({ productId: product.id, value: safe });
  };

  const handleAddToBag = () => {
    if (onAddToCart) {
      onAddToCart(product);
      return;
    }

    const result = addItem(product, selectedQuantity);
    setBagFeedback({
      productId: product.id,
      ok: result.ok,
      message: result.message,
    });
    if (result.ok) {
      setQuantityState({ productId: product.id, value: 1 });
    }
  };

  const renderPurchaseAction = () => {
    if (product.inStock === false) {
      return (
        <div className="product-detail__purchase">
          <button
            type="button"
            disabled
            className="product-detail__bag-btn"
          >
            Out of Stock
          </button>
          <p className="product-detail__bag-note">
            This saree is currently unavailable. Use WhatsApp below if you would
            like assistance finding a similar piece.
          </p>
        </div>
      );
    }

    if (product.inStock === undefined) {
      return (
        <div className="product-detail__purchase">
          <button
            type="button"
            disabled
            className="product-detail__bag-btn"
          >
            Availability on Request
          </button>
          <p className="product-detail__bag-note">
            Please contact us via WhatsApp below to confirm current availability
            for this saree.
          </p>
        </div>
      );
    }

    const stockReached = remainingStock !== null && remainingStock === 0;

    return (
      <div className="product-detail__purchase">
        <div className="product-detail__purchase-row">
          <div
            className="product-detail__stepper"
            role="group"
            aria-label={`Quantity for ${product.name}`}
          >
            <button
              type="button"
              className="product-detail__step-btn"
              aria-label={`Decrease quantity of ${product.name}`}
              disabled={selectedQuantity <= 1}
              onClick={() => setSelectedQuantity(selectedQuantity - 1)}
            >
              −
            </button>
            <span className="product-detail__qty" aria-live="polite">
              {selectedQuantity}
            </span>
            <button
              type="button"
              className="product-detail__step-btn"
              aria-label={`Increase quantity of ${product.name}`}
              disabled={!canIncrement}
              onClick={() => setSelectedQuantity(selectedQuantity + 1)}
            >
              +
            </button>
          </div>

          <button
            type="button"
            disabled={stockReached}
            className="product-detail__bag-btn"
            onClick={handleAddToBag}
          >
            {stockReached ? 'Maximum Available in Bag' : 'Add to Bag'}
          </button>
        </div>

        {activeFeedback && (
          <div
            className={`product-detail__bag-feedback ${activeFeedback.ok ? '' : 'is-error'}`}
            role="status"
          >
            <span>{activeFeedback.message}</span>
            {activeFeedback.ok && (
              <Link
                to={`/cart${previewSuffix}`}
                className="product-detail__view-bag"
              >
                View Bag
              </Link>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="product-detail">
      <div className="product-detail__inner container">
        {isQaPreview && (
          <div className="product-detail__preview-banner" role="status">
            {BRAND.name} DEVELOPMENT PREVIEW — SAMPLE PRODUCTS, NOT REAL STOCK
          </div>
        )}

        {/* ── Breadcrumb ───────────────────────────────────────── */}
        <nav className="product-detail__breadcrumb" aria-label="Breadcrumb">
          <ol className="product-detail__breadcrumb-list">
            <li>
              <Link to="/" className="product-detail__breadcrumb-link">
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="product-detail__breadcrumb-sep">
              /
            </li>
            <li>
              <Link
                to={`/shop${previewSuffix}`}
                className="product-detail__breadcrumb-link"
              >
                Shop
              </Link>
            </li>
            {categoryLabel && product.category && (
              <>
                <li
                  aria-hidden="true"
                  className="product-detail__breadcrumb-sep"
                >
                  /
                </li>
                <li>
                  <Link
                    to={`/shop?category=${product.category}${isQaPreview ? '&preview=qa' : ''}`}
                    className="product-detail__breadcrumb-link"
                  >
                    {categoryLabel}
                  </Link>
                </li>
              </>
            )}
            <li aria-hidden="true" className="product-detail__breadcrumb-sep">
              /
            </li>
            <li>
              <span
                aria-current="page"
                className="product-detail__breadcrumb-current"
              >
                {product.name}
              </span>
            </li>
          </ol>
        </nav>

        {/* ── Two-Column Product Composition ───────────────────── */}
        <div className="product-detail__layout">
          <div className="product-detail__gallery-col">
            <ProductGallery
              key={product.id}
              images={images}
              productName={product.name}
              placeholderLabel={categoryLabel ?? 'Saree'}
            />
          </div>

          <div className="product-detail__info-col">
            {categoryLabel && (
              <p className="product-detail__category">{categoryLabel}</p>
            )}

            <h1 className="product-detail__title">{product.name}</h1>

            <div className="product-detail__meta">
              <p className="product-detail__price">
                {formatPrice(product.price)}
              </p>
              <span
                className={`product-detail__availability product-detail__availability--${availabilityTone}`}
              >
                {availabilityLabel}
              </span>
            </div>

            {product.sku && (
              <p className="product-detail__sku">SKU: {product.sku}</p>
            )}

            {product.description && (
              <p className="product-detail__description">
                {product.description}
              </p>
            )}

            {renderPurchaseAction()}

            <WhatsAppAssistance
              productName={product.name}
              sku={product.sku}
              productPath={`/products/${product.id}`}
            />

            {specGroups.length > 0 && (
              <div
                className="product-detail__specs"
                aria-label="Product specifications"
              >
                {specGroups.map((group) => (
                  <div key={group.title} className="product-detail__spec-group">
                    <h2 className="product-detail__section-heading">
                      {group.title}
                    </h2>
                    <dl className="product-detail__spec-list">
                      {group.items.map((spec) => (
                        <div
                          key={spec.label}
                          className="product-detail__spec-row"
                        >
                          <dt className="product-detail__spec-term">
                            {spec.label}
                          </dt>
                          <dd className="product-detail__spec-value">
                            {spec.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Related Sarees ───────────────────────────────────── */}
        {relatedProducts.length > 0 && (
          <section
            ref={relatedRef}
            className={`product-detail__related ${relatedVisible ? 'is-revealed' : ''}`}
            aria-labelledby="related-heading"
          >
            <header className="product-detail__related-header">
              <p className="product-detail__related-eyebrow">More to Explore</p>
              <h2 id="related-heading" className="product-detail__related-title">
                Related Sarees
              </h2>
            </header>
            <ProductGrid
              products={relatedProducts}
              getProductHref={(item) =>
                item.href ?? `/products/${item.id}${previewSuffix}`
              }
            />
          </section>
        )}
      </div>
    </div>
  );
}
