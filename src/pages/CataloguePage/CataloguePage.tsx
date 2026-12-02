import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { DrapeLine } from '../../components/DrapeLine/DrapeLine';
import { FilterPanel } from '../../components/FilterPanel/FilterPanel';
import { ProductGrid } from '../../components/ProductGrid/ProductGrid';
import { BRAND } from '../../data/brand';
import { getCollectionTitle } from '../../data/collections';
import { catalogueProducts, formatPrice } from '../../data/products';
import { qaCatalogue } from '../../data/qaCatalogue';
import {
  buildSearchParamsFromFilters,
  countActiveFilters,
  EMPTY_FILTERS,
  filterProducts,
  getAvailableFilterOptions,
  parseFiltersFromSearchParams,
  sortProducts,
  validatePriceRange,
  type CatalogueFilters,
  type SortOption,
} from '../../utils/catalogue';
import './CataloguePage.css';

interface ActiveChip {
  key: string;
  label: string;
  onRemove: () => void;
}

function withPreviewParam(
  params: URLSearchParams,
  isQaPreview: boolean,
): URLSearchParams {
  if (isQaPreview) {
    params.set('preview', 'qa');
  }
  return params;
}

export function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isQaPreview = import.meta.env.DEV && searchParams.get('preview') === 'qa';
  const activeProducts = isQaPreview ? qaCatalogue : catalogueProducts;
  const searchKey = searchParams.toString();
  const appliedFilters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams],
  );

  // Preserve typed desktop price inputs while invalid so keystrokes aren't lost;
  // automatically resets whenever URL searchParams change (e.g. Back/Forward).
  const [desktopPriceDraft, setDesktopPriceDraft] = useState<{
    key: string;
    minPrice: string;
    maxPrice: string;
  } | null>(null);
  const [searchDraft, setSearchDraft] = useState<{
    key: string;
    value: string;
  } | null>(null);
  const activeSearchDraft =
    searchDraft && searchDraft.key === searchKey ? searchDraft.value : null;
  const searchInputValue = activeSearchDraft ?? appliedFilters.query;
  const activeDesktopPrice =
    desktopPriceDraft && desktopPriceDraft.key === searchKey
      ? desktopPriceDraft
      : null;

  const desktopFilters: CatalogueFilters = activeDesktopPrice
    ? {
        ...appliedFilters,
        minPrice: activeDesktopPrice.minPrice,
        maxPrice: activeDesktopPrice.maxPrice,
      }
    : appliedFilters;

  const desktopPriceValidation = validatePriceRange(
    desktopFilters.minPrice,
    desktopFilters.maxPrice,
  );

  // Mobile filter drawer state
  const dialogRef = useRef<HTMLDialogElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draftFilters, setDraftFilters] =
    useState<CatalogueFilters>(appliedFilters);

  const draftPriceValidation = validatePriceRange(
    draftFilters.minPrice,
    draftFilters.maxPrice,
  );

  const options = useMemo(
    () => getAvailableFilterOptions(activeProducts),
    [activeProducts],
  );

  const filteredProducts = useMemo(
    () => filterProducts(activeProducts, appliedFilters),
    [activeProducts, appliedFilters],
  );

  const sortedProducts = useMemo(
    () =>
      sortProducts(
        filteredProducts,
        appliedFilters.sort,
        options.canSortByNewest,
      ),
    [filteredProducts, appliedFilters.sort, options.canSortByNewest],
  );

  const hasInventory = activeProducts.length > 0;
  const activeCategoryLabel =
    appliedFilters.categories.length === 1
      ? getCollectionTitle(appliedFilters.categories[0])
      : null;

  useEffect(() => {
    const prevTitle = document.title;
    document.title = activeCategoryLabel
      ? `${activeCategoryLabel} — ${BRAND.name}`
      : `Shop — ${BRAND.name}`;
    return () => {
      document.title = prevTitle;
    };
  }, [activeCategoryLabel]);

  const commitFilters = useCallback(
    (next: CatalogueFilters) => {
      setDesktopPriceDraft(null);
      setSearchDraft(null);
      setSearchParams(
        withPreviewParam(buildSearchParamsFromFilters(next), isQaPreview),
      );
    },
    [isQaPreview, setSearchParams],
  );

  const handleSearchChange = useCallback(
    (nextQuery: string) => {
      if (nextQuery !== '' && nextQuery.trim() === '') {
        setSearchDraft({ key: searchKey, value: nextQuery });
        if (appliedFilters.query !== '') {
          setSearchParams(
            withPreviewParam(
              buildSearchParamsFromFilters({ ...appliedFilters, query: '' }),
              isQaPreview,
            ),
          );
        }
        return;
      }

      setSearchDraft(null);
      commitFilters({ ...appliedFilters, query: nextQuery });
    },
    [appliedFilters, commitFilters, isQaPreview, searchKey, setSearchParams],
  );

  const handleDesktopFilterChange = useCallback(
    (next: CatalogueFilters) => {
      const check = validatePriceRange(next.minPrice, next.maxPrice);

      if (!check.valid) {
        const safeNext: CatalogueFilters = {
          ...next,
          minPrice: appliedFilters.minPrice,
          maxPrice: appliedFilters.maxPrice,
        };
        const nextParams = withPreviewParam(
          buildSearchParamsFromFilters(safeNext),
          isQaPreview,
        );
        const nextKey = nextParams.toString();
        if (nextKey !== searchKey) {
          setSearchParams(nextParams);
        }
        setDesktopPriceDraft({
          key: nextKey,
          minPrice: next.minPrice,
          maxPrice: next.maxPrice,
        });
        return;
      }

      commitFilters(next);
    },
    [
      appliedFilters.maxPrice,
      appliedFilters.minPrice,
      commitFilters,
      isQaPreview,
      searchKey,
      setSearchParams,
    ],
  );

  const handleClearAll = useCallback(() => {
    setDesktopPriceDraft(null);
    setSearchDraft(null);
    setSearchParams(withPreviewParam(new URLSearchParams(), isQaPreview));
  }, [isQaPreview, setSearchParams]);

  const openDrawer = () => {
    setDraftFilters(appliedFilters);
    setDrawerOpen(true);
    dialogRef.current?.showModal();
  };

  const closeDrawer = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  const handleDialogClose = useCallback(() => {
    setDrawerOpen(false);
    if (window.matchMedia('(max-width: 768px)').matches) {
      filterButtonRef.current?.focus();
    }
  }, []);

  const handleApplyDraft = () => {
    if (!draftPriceValidation.valid) return;
    commitFilters(draftFilters);
    closeDrawer();
  };

  // Lock body scroll and close drawer automatically when resizing to desktop
  useEffect(() => {
    if (!drawerOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const mql = window.matchMedia('(min-width: 769px)');
    const handleBreakpoint = (e: MediaQueryListEvent) => {
      if (e.matches) closeDrawer();
    };
    mql.addEventListener('change', handleBreakpoint);

    return () => {
      mql.removeEventListener('change', handleBreakpoint);
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen, closeDrawer]);

  const activeChips: ActiveChip[] = [];
  if (hasInventory) {
    if (appliedFilters.query.trim()) {
      activeChips.push({
        key: 'q',
        label: `Search: “${appliedFilters.query.trim()}”`,
        onRemove: () => commitFilters({ ...appliedFilters, query: '' }),
      });
    }
    appliedFilters.categories.forEach((cat) => {
      activeChips.push({
        key: `cat-${cat}`,
        label: getCollectionTitle(cat),
        onRemove: () =>
          commitFilters({
            ...appliedFilters,
            categories: appliedFilters.categories.filter((c) => c !== cat),
          }),
      });
    });
    if (appliedFilters.minPrice || appliedFilters.maxPrice) {
      const minLabel = appliedFilters.minPrice
        ? formatPrice(Number(appliedFilters.minPrice))
        : '₹0';
      const maxLabel = appliedFilters.maxPrice
        ? formatPrice(Number(appliedFilters.maxPrice))
        : 'Any';
      activeChips.push({
        key: 'price',
        label: `Price: ${minLabel} – ${maxLabel}`,
        onRemove: () =>
          commitFilters({ ...appliedFilters, minPrice: '', maxPrice: '' }),
      });
    }
    appliedFilters.colours.forEach((colour) => {
      activeChips.push({
        key: `colour-${colour}`,
        label: `Colour: ${colour}`,
        onRemove: () =>
          commitFilters({
            ...appliedFilters,
            colours: appliedFilters.colours.filter((c) => c !== colour),
          }),
      });
    });
    appliedFilters.fabrics.forEach((fabric) => {
      activeChips.push({
        key: `fabric-${fabric}`,
        label: `Fabric: ${fabric}`,
        onRemove: () =>
          commitFilters({
            ...appliedFilters,
            fabrics: appliedFilters.fabrics.filter((f) => f !== fabric),
          }),
      });
    });
    appliedFilters.occasions.forEach((occasion) => {
      activeChips.push({
        key: `occasion-${occasion}`,
        label: `Occasion: ${occasion}`,
        onRemove: () =>
          commitFilters({
            ...appliedFilters,
            occasions: appliedFilters.occasions.filter((o) => o !== occasion),
          }),
      });
    });
    if (appliedFilters.inStockOnly) {
      activeChips.push({
        key: 'inStock',
        label: 'In stock only',
        onRemove: () => commitFilters({ ...appliedFilters, inStockOnly: false }),
      });
    }
  }

  const activeFilterCount = countActiveFilters(appliedFilters);
  const sortSelectValue =
    appliedFilters.sort === 'newest' && !options.canSortByNewest
      ? 'recommended'
      : appliedFilters.sort;

  return (
    <section
      className={`catalogue ${!hasInventory ? 'catalogue--empty' : ''}`}
      aria-labelledby="catalogue-heading"
    >
      <div className="catalogue__inner container">
        {isQaPreview && (
          <div className="catalogue__preview-banner" role="status">
            {BRAND.name} DEVELOPMENT PREVIEW — SAMPLE PRODUCTS, NOT REAL STOCK
          </div>
        )}

        {/* ── Breadcrumb ─────────────────────────────────────────── */}
        <nav className="catalogue__breadcrumb" aria-label="Breadcrumb">
          <ol className="catalogue__breadcrumb-list">
            <li>
              <Link to="/" className="catalogue__breadcrumb-link">
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="catalogue__breadcrumb-sep">
              /
            </li>
            <li>
              {activeCategoryLabel ? (
                <Link
                  to={isQaPreview ? '/shop?preview=qa' : '/shop'}
                  className="catalogue__breadcrumb-link"
                >
                  Shop
                </Link>
              ) : (
                <span aria-current="page" className="catalogue__breadcrumb-current">
                  Shop
                </span>
              )}
            </li>
            {activeCategoryLabel && (
              <>
                <li aria-hidden="true" className="catalogue__breadcrumb-sep">
                  /
                </li>
                <li>
                  <span
                    aria-current="page"
                    className="catalogue__breadcrumb-current"
                  >
                    {activeCategoryLabel}
                  </span>
                </li>
              </>
            )}
          </ol>
        </nav>

        {/* ── Editorial header ───────────────────────────────────── */}
        <header className="catalogue__header">
          <div className="catalogue__header-copy">
            <h1 id="catalogue-heading" className="catalogue__title">
              Find Your Drape
            </h1>
            <p className="catalogue__subtitle">
              Explore a considered selection of sarees for every occasion and
              expression of style.
            </p>
          </div>
          {hasInventory && (
            <p className="catalogue__count" aria-live="polite">
              {sortedProducts.length}{' '}
              {sortedProducts.length === 1 ? 'saree' : 'sarees'}
            </p>
          )}
        </header>

        {!hasInventory ? (
          /* ── Empty catalogue state ────────────────────────────── */
          <div className="catalogue__empty">
            <div className="catalogue__empty-editorial">
              <DrapeLine className="catalogue__drape-line" />
              <ProductGrid
                products={[]}
                emptyMessage="Selections will appear here as pieces become available."
                emptyAction={
                  <Link to="/#collections" className="catalogue__empty-link">
                    Explore Collections
                  </Link>
                }
              />
            </div>
          </div>
        ) : (
          /* ── Active catalogue layout ──────────────────────────── */
          <div className="catalogue__layout">
            <aside className="catalogue__sidebar" aria-label="Product filters">
              <FilterPanel
                idPrefix="desktop"
                filters={desktopFilters}
                options={options}
                priceError={desktopPriceValidation.error}
                onChange={handleDesktopFilterChange}
                onClearAll={handleClearAll}
                showClearHeader
              />
            </aside>

            <div className="catalogue__main">
              <div className="catalogue__toolbar">
                <div className="catalogue__search">
                  <label htmlFor="catalogue-search" className="visually-hidden">
                    Search sarees
                  </label>
                  <svg
                    className="catalogue__search-icon"
                    viewBox="0 0 18 18"
                    width="16"
                    height="16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.25" />
                    <path d="M12.2 12.2L15.8 15.8" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
                  </svg>
                  <input
                    id="catalogue-search"
                    type="search"
                    placeholder="Search sarees..."
                    value={searchInputValue}
                    className="catalogue__search-input"
                    onChange={(e) => handleSearchChange(e.target.value)}
                  />
                </div>

                <div className="catalogue__controls">
                  <button
                    ref={filterButtonRef}
                    type="button"
                    className="catalogue__filter-trigger"
                    onClick={openDrawer}
                  >
                    Filters
                    {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </button>

                  <div className="catalogue__sort">
                    <label htmlFor="catalogue-sort" className="visually-hidden">
                      Sort sarees
                    </label>
                    <select
                      id="catalogue-sort"
                      value={sortSelectValue}
                      className="catalogue__sort-select"
                      onChange={(e) =>
                        commitFilters({
                          ...appliedFilters,
                          sort: e.target.value as SortOption,
                        })
                      }
                    >
                      <option value="recommended">Sort: Recommended</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                      {options.canSortByNewest && (
                        <option value="newest">Newest</option>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {activeChips.length > 0 && (
                <div
                  className="catalogue__chips"
                  aria-label="Active filters"
                >
                  {activeChips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      className="catalogue__chip"
                      onClick={chip.onRemove}
                    >
                      <span>{chip.label}</span>
                      <span aria-hidden="true">×</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="catalogue__chips-clear"
                    onClick={handleClearAll}
                  >
                    Clear all
                  </button>
                </div>
              )}

              <ProductGrid
                products={sortedProducts}
                getProductHref={(product) =>
                  product.href ??
                  `/products/${product.id}${isQaPreview ? '?preview=qa' : ''}`
                }
                emptyMessage="No sarees match your current selection."
                emptyAction={
                  <button
                    type="button"
                    className="catalogue__empty-clear"
                    onClick={handleClearAll}
                  >
                    Clear all filters
                  </button>
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* ── Mobile / Tablet Filter Drawer ──────────────────────── */}
      <dialog
        ref={dialogRef}
        className="catalogue__drawer"
        aria-labelledby="filter-drawer-title"
        onClose={handleDialogClose}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeDrawer();
        }}
      >
        {drawerOpen && (
          <div className="catalogue__drawer-panel">
            <div className="catalogue__drawer-handle" aria-hidden="true" />
            <div className="catalogue__drawer-header">
              <h2 id="filter-drawer-title" className="catalogue__drawer-title">
                Filters
              </h2>
              <button
                type="button"
                className="catalogue__drawer-close"
                aria-label="Close filters"
                onClick={closeDrawer}
              >
                ×
              </button>
            </div>

            <div className="catalogue__drawer-body">
              <FilterPanel
                idPrefix="mobile"
                filters={draftFilters}
                options={options}
                priceError={draftPriceValidation.error}
                onChange={setDraftFilters}
              />
            </div>

            <div className="catalogue__drawer-footer">
              <button
                type="button"
                className="catalogue__drawer-btn catalogue__drawer-btn--ghost"
                onClick={() =>
                  setDraftFilters({
                    ...EMPTY_FILTERS,
                    sort: draftFilters.sort,
                  })
                }
              >
                Clear all
              </button>
              <div className="catalogue__drawer-actions">
                <button
                  type="button"
                  className="catalogue__drawer-btn catalogue__drawer-btn--secondary"
                  onClick={closeDrawer}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="catalogue__drawer-btn catalogue__drawer-btn--primary"
                  onClick={handleApplyDraft}
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
