import type { CollectionId } from './collections';

export type { CollectionId } from './collections';

export interface ProductImage {
  url: string;
  alt?: string;
  label?: string;
}

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  price: number; // INR, numeric — use formatPrice() for display
  imageUrl?: string; // absent → show placeholder
  images?: ProductImage[]; // optional multi-image gallery views
  category?: CollectionId;
  sku?: string;
  href?: string; // optional custom URL override
  colour?: string;
  fabric?: string;
  occasion?: string;
  inStock?: boolean;
  stockQuantity?: number; // optional numeric stock limit when backend inventory exists
  publishedAt?: string; // ISO date string (e.g. YYYY-MM-DD) for Newest sort
  description?: string;
  sareeLength?: string;
  blousePiece?: string;
  designDetails?: string;
  careInstructions?: string;
  additionalSpecifications?: ProductSpecification[];
}

export function getProductImages(product: Product): ProductImage[] {
  if (product.images && product.images.length > 0) {
    return product.images;
  }
  if (product.imageUrl) {
    return [{ url: product.imageUrl, alt: product.name }];
  }
  return [];
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** Formats a numeric INR price for display. Example: 4500 → "₹4,500" */
export function formatPrice(price: number): string {
  return inrFormatter.format(price);
}

export const bestsellers: Product[] = [];

export const newArrivals: Product[] = [];

export const catalogueProducts: Product[] = [];
