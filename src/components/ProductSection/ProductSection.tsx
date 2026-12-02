import type { Product } from '../../data/products';
import { useRevealOnScroll } from '../../hooks/useRevealOnScroll';
import { ProductGrid } from '../ProductGrid/ProductGrid';
import './ProductSection.css';

interface ProductSectionProps {
  id: string;
  title: string;
  description?: string;
  products: Product[];
  emptyMessage?: string;
  variant?: 'default' | 'alt';
}

export function ProductSection({
  id,
  title,
  description,
  products,
  emptyMessage,
  variant = 'default',
}: ProductSectionProps) {
  const [innerRef, innerVisible] = useRevealOnScroll<HTMLDivElement>(
    0.15,
    '0px 0px -12% 0px',
  );
  const headingId = `${id}-heading`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={[
        'product-section',
        variant === 'alt' ? 'product-section--alt' : '',
        products.length === 0 ? 'product-section--empty' : '',
        innerVisible ? 'is-revealed' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div ref={innerRef} className="product-section__inner container">
        <header className="product-section__header">
          <div className="product-section__heading-group">
            <h2 id={headingId} className="product-section__title">
              {title}
            </h2>
            {description && (
              <p className="product-section__intro">{description}</p>
            )}
          </div>
          {products.length > 0 && (
            <span className="product-section__count">
              {products.length} {products.length === 1 ? 'piece' : 'pieces'}
            </span>
          )}
        </header>

        <div className="product-section__body">
          <ProductGrid products={products} emptyMessage={emptyMessage} />
        </div>
      </div>
    </section>
  );
}
