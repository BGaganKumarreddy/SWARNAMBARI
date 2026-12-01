import type { ReactNode } from 'react';
import type { Product } from '../../data/products';
import { ProductCard } from '../ProductCard/ProductCard';
import './ProductGrid.css';

interface ProductGridProps {
  products: Product[];
  emptyMessage?: string;
  emptyAction?: ReactNode;
  getProductHref?: (product: Product) => string | undefined;
}

export function ProductGrid({
  products,
  emptyMessage = 'Our curated selection is arriving soon.',
  emptyAction,
  getProductHref,
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="product-grid__empty">
        <p className="product-grid__empty-text">{emptyMessage}</p>
        {emptyAction && (
          <div className="product-grid__empty-action">{emptyAction}</div>
        )}
      </div>
    );
  }

  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          href={getProductHref ? getProductHref(product) : undefined}
        />
      ))}
    </div>
  );
}
