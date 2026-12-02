import type { CollectionId } from '../../data/collections';
import type {
  AvailableFilterOptions,
  CatalogueFilters,
} from '../../utils/catalogue';
import './FilterPanel.css';

interface FilterPanelProps {
  filters: CatalogueFilters;
  options: AvailableFilterOptions;
  priceError: string | null;
  onChange: (next: CatalogueFilters) => void;
  onClearAll?: () => void;
  idPrefix: string;
  showClearHeader?: boolean;
}

function toggleListValue<T extends string>(list: T[], value: T): T[] {
  const normalized = value.toLowerCase();
  const exists = list.some((item) => item.toLowerCase() === normalized);
  return exists
    ? list.filter((item) => item.toLowerCase() !== normalized)
    : [...list, value];
}

export function FilterPanel({
  filters,
  options,
  priceError,
  onChange,
  onClearAll,
  idPrefix,
  showClearHeader = false,
}: FilterPanelProps) {
  const minInputId = `${idPrefix}-min-price`;
  const maxInputId = `${idPrefix}-max-price`;
  const priceErrorId = `${idPrefix}-price-error`;

  const hasActiveFilters =
    filters.categories.length > 0 ||
    filters.colours.length > 0 ||
    filters.fabrics.length > 0 ||
    filters.occasions.length > 0 ||
    filters.inStockOnly ||
    filters.minPrice.trim() !== '' ||
    filters.maxPrice.trim() !== '';

  const renderCheckboxGroup = (
    legend: string,
    items: { value: string; label: string }[],
    selected: string[],
    onToggle: (value: string) => void,
  ) => {
    if (items.length === 0) return null;

    return (
      <fieldset className="filter-panel__group">
        <legend className="filter-panel__legend">{legend}</legend>
        <ul className="filter-panel__list">
          {items.map((item) => {
            const checked = selected.some(
              (v) => v.toLowerCase() === item.value.toLowerCase(),
            );
            return (
              <li key={item.value}>
                <label
                  className={`filter-panel__option ${checked ? 'is-checked' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="filter-panel__checkbox"
                    checked={checked}
                    onChange={() => onToggle(item.value)}
                  />
                  <span className="filter-panel__option-label">{item.label}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
    );
  };

  return (
    <div className="filter-panel">
      {showClearHeader && (
        <div className="filter-panel__header">
          <h2 className="filter-panel__heading">Filters</h2>
          {hasActiveFilters && onClearAll && (
            <button
              type="button"
              className="filter-panel__clear"
              onClick={onClearAll}
            >
              Clear all
            </button>
          )}
        </div>
      )}

      {renderCheckboxGroup(
        'Category',
        options.categories,
        filters.categories,
        (value) =>
          onChange({
            ...filters,
            categories: toggleListValue<CollectionId>(
              filters.categories,
              value as CollectionId,
            ),
          }),
      )}

      <fieldset className="filter-panel__group">
        <legend className="filter-panel__legend">Price (INR)</legend>
        <div className="filter-panel__price-row">
          <div className="filter-panel__price-field">
            <label htmlFor={minInputId} className="filter-panel__price-label">
              Min (₹)
            </label>
            <input
              id={minInputId}
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={filters.minPrice}
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? priceErrorId : undefined}
              className="filter-panel__price-input"
              onChange={(e) =>
                onChange({ ...filters, minPrice: e.target.value })
              }
            />
          </div>
          <div className="filter-panel__price-field">
            <label htmlFor={maxInputId} className="filter-panel__price-label">
              Max (₹)
            </label>
            <input
              id={maxInputId}
              type="text"
              inputMode="numeric"
              placeholder="Any"
              value={filters.maxPrice}
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? priceErrorId : undefined}
              className="filter-panel__price-input"
              onChange={(e) =>
                onChange({ ...filters, maxPrice: e.target.value })
              }
            />
          </div>
        </div>
        {priceError && (
          <p id={priceErrorId} className="filter-panel__error" role="alert">
            {priceError}
          </p>
        )}
      </fieldset>

      {renderCheckboxGroup(
        'Colour',
        options.colours.map((c) => ({ value: c, label: c })),
        filters.colours,
        (value) =>
          onChange({
            ...filters,
            colours: toggleListValue(filters.colours, value),
          }),
      )}

      {renderCheckboxGroup(
        'Fabric',
        options.fabrics.map((f) => ({ value: f, label: f })),
        filters.fabrics,
        (value) =>
          onChange({
            ...filters,
            fabrics: toggleListValue(filters.fabrics, value),
          }),
      )}

      {renderCheckboxGroup(
        'Occasion',
        options.occasions.map((o) => ({ value: o, label: o })),
        filters.occasions,
        (value) =>
          onChange({
            ...filters,
            occasions: toggleListValue(filters.occasions, value),
          }),
      )}

      {options.hasAvailability && (
        <fieldset className="filter-panel__group">
          <legend className="filter-panel__legend">Availability</legend>
          <label
            className={`filter-panel__option ${filters.inStockOnly ? 'is-checked' : ''}`}
          >
            <input
              type="checkbox"
              className="filter-panel__checkbox"
              checked={filters.inStockOnly}
              onChange={(e) =>
                onChange({ ...filters, inStockOnly: e.target.checked })
              }
            />
            <span className="filter-panel__option-label">In stock only</span>
          </label>
        </fieldset>
      )}
    </div>
  );
}
