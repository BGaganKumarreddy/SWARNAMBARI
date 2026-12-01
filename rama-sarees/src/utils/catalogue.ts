import {
  collections,
  getCollectionTitle,
  isCollectionId,
  type CollectionId,
} from '../data/collections';
import type { Product } from '../data/products';

export type SortOption = 'recommended' | 'price-asc' | 'price-desc' | 'newest';

export interface CatalogueFilters {
  query: string;
  categories: CollectionId[];
  colours: string[];
  fabrics: string[];
  occasions: string[];
  inStockOnly: boolean;
  minPrice: string;
  maxPrice: string;
  sort: SortOption;
}

export interface AvailableFilterOptions {
  categories: { value: CollectionId; label: string }[];
  colours: string[];
  fabrics: string[];
  occasions: string[];
  hasAvailability: boolean;
  canSortByNewest: boolean;
}

export interface PriceValidationResult {
  valid: boolean;
  min: number | null;
  max: number | null;
  error: string | null;
}

export const EMPTY_FILTERS: CatalogueFilters = {
  query: '',
  categories: [],
  colours: [],
  fabrics: [],
  occasions: [],
  inStockOnly: false,
  minPrice: '',
  maxPrice: '',
  sort: 'recommended',
};

function parseListParam(params: URLSearchParams, key: string): string[] {
  const values = params
    .getAll(key)
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean);
  return Array.from(new Set(values));
}

function parseSortParam(value: string | null): SortOption {
  if (value === 'price-asc' || value === 'price-desc' || value === 'newest') {
    return value;
  }
  return 'recommended';
}

export function parseFiltersFromSearchParams(
  params: URLSearchParams,
): CatalogueFilters {
  const categories = parseListParam(params, 'category').filter(isCollectionId);
  const rawMin = params.get('minPrice') ?? '';
  const rawMax = params.get('maxPrice') ?? '';
  const minValid = validatePriceRange(rawMin, '').valid;
  const maxValid = validatePriceRange('', rawMax).valid;
  const minPrice = minValid ? rawMin.trim() : '';
  const maxPrice = maxValid ? rawMax.trim() : '';
  const rangeValid = validatePriceRange(minPrice, maxPrice).valid;

  return {
    query: params.get('q') ?? '',
    categories,
    colours: parseListParam(params, 'colour'),
    fabrics: parseListParam(params, 'fabric'),
    occasions: parseListParam(params, 'occasion'),
    inStockOnly: params.get('inStock') === 'true',
    minPrice: rangeValid ? minPrice : '',
    maxPrice: rangeValid ? maxPrice : '',
    sort: parseSortParam(params.get('sort')),
  };
}

export function buildSearchParamsFromFilters(
  filters: CatalogueFilters,
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.query.trim()) params.set('q', filters.query);

  filters.categories.forEach((c) => params.append('category', c));
  filters.colours.forEach((c) => params.append('colour', c));
  filters.fabrics.forEach((f) => params.append('fabric', f));
  filters.occasions.forEach((o) => params.append('occasion', o));

  if (filters.inStockOnly) params.set('inStock', 'true');

  const priceCheck = validatePriceRange(filters.minPrice, filters.maxPrice);
  if (priceCheck.valid) {
    if (priceCheck.min !== null) params.set('minPrice', String(priceCheck.min));
    if (priceCheck.max !== null) params.set('maxPrice', String(priceCheck.max));
  }

  if (filters.sort !== 'recommended') {
    params.set('sort', filters.sort);
  }

  return params;
}

export function validatePriceRange(
  minRaw: string,
  maxRaw: string,
): PriceValidationResult {
  const minTrim = minRaw.trim();
  const maxTrim = maxRaw.trim();

  let min: number | null = null;
  let max: number | null = null;

  if (minTrim !== '') {
    if (!/^\d+(\.\d+)?$/.test(minTrim)) {
      return {
        valid: false,
        min: null,
        max: null,
        error: 'Minimum price must be a non-negative number.',
      };
    }
    min = Number(minTrim);
  }

  if (maxTrim !== '') {
    if (!/^\d+(\.\d+)?$/.test(maxTrim)) {
      return {
        valid: false,
        min: null,
        max: null,
        error: 'Maximum price must be a non-negative number.',
      };
    }
    max = Number(maxTrim);
  }

  if (min !== null && max !== null && min > max) {
    return {
      valid: false,
      min,
      max,
      error: 'Minimum price cannot exceed maximum price.',
    };
  }

  return { valid: true, min, max, error: null };
}

function hasValidPublishedDate(product: Product): boolean {
  return Boolean(product.publishedAt) && !Number.isNaN(Date.parse(product.publishedAt!));
}

export function getAvailableFilterOptions(
  products: Product[],
): AvailableFilterOptions {
  if (products.length === 0) {
    return {
      categories: [],
      colours: [],
      fabrics: [],
      occasions: [],
      hasAvailability: false,
      canSortByNewest: false,
    };
  }

  const presentCategories = new Set<CollectionId>();
  const colours = new Set<string>();
  const fabrics = new Set<string>();
  const occasions = new Set<string>();
  let hasAvailability = false;
  let allHaveValidDates = true;

  for (const product of products) {
    if (product.category) presentCategories.add(product.category);
    if (product.colour?.trim()) colours.add(product.colour.trim());
    if (product.fabric?.trim()) fabrics.add(product.fabric.trim());
    if (product.occasion?.trim()) occasions.add(product.occasion.trim());
    if (typeof product.inStock === 'boolean') hasAvailability = true;
    if (!hasValidPublishedDate(product)) allHaveValidDates = false;
  }

  const categories = collections
    .filter((col) => presentCategories.has(col.id))
    .map((col) => ({ value: col.id, label: col.title }));

  return {
    categories,
    colours: Array.from(colours).sort((a, b) => a.localeCompare(b)),
    fabrics: Array.from(fabrics).sort((a, b) => a.localeCompare(b)),
    occasions: Array.from(occasions).sort((a, b) => a.localeCompare(b)),
    hasAvailability,
    canSortByNewest: allHaveValidDates,
  };
}

function matchesMulti(
  productValue: string | undefined,
  selected: string[],
): boolean {
  if (selected.length === 0) return true;
  if (!productValue) return false;
  const normalized = productValue.trim().toLowerCase();
  return selected.some((v) => v.trim().toLowerCase() === normalized);
}

export function filterProducts(
  products: Product[],
  filters: CatalogueFilters,
): Product[] {
  const query = filters.query.trim().replace(/\s+/g, ' ').toLowerCase();
  const priceCheck = validatePriceRange(filters.minPrice, filters.maxPrice);

  return products.filter((product) => {
    if (query) {
      const haystack = [
        product.name,
        product.category ? getCollectionTitle(product.category) : '',
        product.colour ?? '',
        product.fabric ?? '',
        product.occasion ?? '',
        product.sku ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    if (
      filters.categories.length > 0 &&
      (!product.category || !filters.categories.includes(product.category))
    ) {
      return false;
    }

    if (!matchesMulti(product.colour, filters.colours)) return false;
    if (!matchesMulti(product.fabric, filters.fabrics)) return false;
    if (!matchesMulti(product.occasion, filters.occasions)) return false;

    if (filters.inStockOnly && product.inStock !== true) return false;

    if (priceCheck.valid) {
      if (priceCheck.min !== null && product.price < priceCheck.min) return false;
      if (priceCheck.max !== null && product.price > priceCheck.max) return false;
    }

    return true;
  });
}

export function sortProducts(
  products: Product[],
  sort: SortOption,
  canSortByNewest: boolean,
): Product[] {
  const copy = [...products];

  switch (sort) {
    case 'price-asc':
      return copy.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return copy.sort((a, b) => b.price - a.price);
    case 'newest':
      if (!canSortByNewest) return copy;
      return copy.sort(
        (a, b) => Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!),
      );
    case 'recommended':
    default:
      return copy;
  }
}

export function countActiveFilters(filters: CatalogueFilters): number {
  let count =
    filters.categories.length +
    filters.colours.length +
    filters.fabrics.length +
    filters.occasions.length;
  if (filters.inStockOnly) count += 1;
  if (filters.minPrice.trim() || filters.maxPrice.trim()) count += 1;
  if (filters.query.trim()) count += 1;
  return count;
}

export function resolveProductById(
  id: string | undefined,
  pool: Product[],
): Product | undefined {
  if (!id) return undefined;
  return pool.find((product) => product.id === id);
}

export function getRelatedProducts(
  product: Product,
  pool: Product[],
  limit = 4,
): Product[] {
  const scored: { item: Product; score: number }[] = [];

  for (const candidate of pool) {
    if (candidate.id === product.id) continue;

    let score = 0;
    if (product.category && candidate.category === product.category) {
      score += 3;
    }
    if (
      product.fabric &&
      candidate.fabric &&
      product.fabric.trim().toLowerCase() ===
        candidate.fabric.trim().toLowerCase()
    ) {
      score += 2;
    }
    if (
      product.occasion &&
      candidate.occasion &&
      product.occasion.trim().toLowerCase() ===
        candidate.occasion.trim().toLowerCase()
    ) {
      score += 1;
    }

    if (score > 0) {
      scored.push({ item: candidate, score });
    }
  }

  return scored
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aStock = a.item.inStock === false ? 0 : 1;
      const bStock = b.item.inStock === false ? 0 : 1;
      return bStock - aStock;
    })
    .slice(0, limit)
    .map((entry) => entry.item);
}
