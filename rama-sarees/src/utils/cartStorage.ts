import { isValidQuantity, type CartItem } from './cart';

export const CART_STORAGE_KEY = 'rama-sarees-cart-v1';
export const QA_CART_STORAGE_KEY = 'rama-sarees-cart-qa-v1';

export interface PersistedCartV1 {
  version: 1;
  items: CartItem[];
  updatedAt: string;
}

export function getCartStorageKey(isQaPreview: boolean): string {
  return isQaPreview ? QA_CART_STORAGE_KEY : CART_STORAGE_KEY;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function normalizePersistedItems(rawItems: unknown): CartItem[] {
  if (!Array.isArray(rawItems)) return [];

  const merged = new Map<string, number>();

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const candidate = entry as { productId?: unknown; quantity?: unknown };
    if (
      typeof candidate.productId !== 'string' ||
      candidate.productId.trim() === '' ||
      !isValidQuantity(candidate.quantity)
    ) {
      continue;
    }

    const id = candidate.productId;
    merged.set(id, (merged.get(id) ?? 0) + candidate.quantity);
  }

  return Array.from(merged, ([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

export function parsePersistedCart(raw: string | null): CartItem[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return [];

    const record = parsed as Partial<PersistedCartV1>;
    if (record.version !== 1) return [];

    return normalizePersistedItems(record.items);
  } catch {
    return [];
  }
}

export function serializePersistedCart(items: CartItem[]): string {
  const payload: PersistedCartV1 = {
    version: 1,
    items: normalizePersistedItems(items),
    updatedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload);
}

export function readCartFromStorage(storageKey: string): CartItem[] {
  const storage = getStorage();
  if (!storage) return [];

  try {
    return parsePersistedCart(storage.getItem(storageKey));
  } catch {
    return [];
  }
}

export function writeCartToStorage(
  storageKey: string,
  items: CartItem[],
): boolean {
  const storage = getStorage();
  if (!storage) return false;

  try {
    storage.setItem(storageKey, serializePersistedCart(items));
    return true;
  } catch {
    return false;
  }
}
