import { useState } from 'react';
import { Link } from 'react-router';
import { getCollectionTitle } from '../../data/collections';
import { formatPrice, type Product } from '../../data/products';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
  href?: string;
}

export function ProductCard({ product, href }: ProductCardProps) {
  const [erroredUrl, setErroredUrl] = useState<string | null>(null);
  const showImage = Boolean(product.imageUrl) && erroredUrl !== product.imageUrl;
  const linkHref = href ?? product.href;
  const placeholderLabel = product.category
    ? getCollectionTitle(product.category)
    : 'Saree';

  const media = showImage ? (
    <img
      src={product.imageUrl}
      alt={product.name}
      className="product-card__image"
      onError={() => setErroredUrl(product.imageUrl ?? null)}
    />
  ) : (
    <div
      className="product-card__placeholder"
      role="img"
      aria-label={`${product.name} — photography coming soon`}
    >
      <span className="product-card__placeholder-label" aria-hidden="true">
        {placeholderLabel}
      </span>
    </div>
  );

  const inner = (
    <>
      <div className="product-card__media">{media}</div>
      <div className="product-card__info">
        {product.category && (
          <p className="product-card__category">
            {getCollectionTitle(product.category)}
          </p>
        )}
        <p className="product-card__name">{product.name}</p>
        <p className="product-card__price">{formatPrice(product.price)}</p>
      </div>
    </>
  );

  if (linkHref) {
    if (linkHref.startsWith('/')) {
      return (
        <Link to={linkHref} className="product-card">
          {inner}
        </Link>
      );
    }

    return (
      <a href={linkHref} className="product-card">
        {inner}
      </a>
    );
  }

  return <article className="product-card">{inner}</article>;
}
