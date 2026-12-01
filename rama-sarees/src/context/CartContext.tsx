import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useSearchParams } from 'react-router';
import {
  bestsellers,
  catalogueProducts,
  newArrivals,
  type Product,
} from '../data/products';
import { qaCatalogue } from '../data/qaCatalogue';
import { CartContext, type CartContextValue } from '../hooks/useCart';
import {
  addCartItem,
  removeCartItem,
  resolveCartItems,
  summarizeCart,
  updateCartItemQuantity,
  type CartItem,
  type CartOperationResult,
} from '../utils/cart';
import {
  CART_STORAGE_KEY,
  QA_CART_STORAGE_KEY,
  readCartFromStorage,
  writeCartToStorage,
} from '../utils/cartStorage';

function getProductionProductPool(): Product[] {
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

interface CartStoreState {
  storageKey: string;
  items: CartItem[];
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [searchParams] = useSearchParams();
  const isQaPreview = import.meta.env.DEV && searchParams.get('preview') === 'qa';
  const activeStorageKey = isQaPreview ? QA_CART_STORAGE_KEY : CART_STORAGE_KEY;

  const [storeState, setStoreState] = useState<CartStoreState>(() => ({
    storageKey: activeStorageKey,
    items: readCartFromStorage(activeStorageKey),
  }));

  // Derive current key's items synchronously so switching between normal and QA
  // routes never renders or persists stale items from the previous key.
  const rawItems =
    storeState.storageKey === activeStorageKey
      ? storeState.items
      : readCartFromStorage(activeStorageKey);

  const latestRef = useRef<CartStoreState>({
    storageKey: activeStorageKey,
    items: rawItems,
  });

  // Sync ref and cross-tab storage updates strictly for the active storage key.
  useEffect(() => {
    latestRef.current = { storageKey: activeStorageKey, items: rawItems };
  }, [activeStorageKey, rawItems]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === activeStorageKey) {
        const synced = readCartFromStorage(activeStorageKey);
        latestRef.current = { storageKey: activeStorageKey, items: synced };
        setStoreState({ storageKey: activeStorageKey, items: synced });
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [activeStorageKey]);

  const productPool = useMemo(
    () => (isQaPreview ? qaCatalogue : getProductionProductPool()),
    [isQaPreview],
  );

  const items = useMemo(
    () => resolveCartItems(rawItems, productPool),
    [rawItems, productPool],
  );

  const summary = useMemo(() => summarizeCart(items), [items]);

  const getCurrentItems = useCallback((): CartItem[] => {
    if (latestRef.current.storageKey === activeStorageKey) {
      return latestRef.current.items;
    }
    return readCartFromStorage(activeStorageKey);
  }, [activeStorageKey]);

  const commitItems = useCallback(
    (nextItems: CartItem[]) => {
      latestRef.current = { storageKey: activeStorageKey, items: nextItems };
      writeCartToStorage(activeStorageKey, nextItems);
      setStoreState({ storageKey: activeStorageKey, items: nextItems });
    },
    [activeStorageKey],
  );

  const addItem = useCallback(
    (product: Product | undefined, quantity = 1): CartOperationResult => {
      const currentItems = getCurrentItems();
      const { items: nextItems, result } = addCartItem(
        currentItems,
        product,
        quantity,
      );
      if (result.ok) {
        commitItems(nextItems);
      }
      return result;
    },
    [commitItems, getCurrentItems],
  );

  const updateQuantity = useCallback(
    (productId: string, nextQuantity: number): CartOperationResult => {
      const currentItems = getCurrentItems();
      const product = productPool.find((p) => p.id === productId);
      const { items: nextItems, result } = updateCartItemQuantity(
        currentItems,
        productId,
        nextQuantity,
        product,
      );
      if (result.ok) {
        commitItems(nextItems);
      }
      return result;
    },
    [commitItems, getCurrentItems, productPool],
  );

  const removeItem = useCallback(
    (productId: string) => {
      const nextItems = removeCartItem(getCurrentItems(), productId);
      commitItems(nextItems);
    },
    [commitItems, getCurrentItems],
  );

  const clearCart = useCallback(() => {
    commitItems([]);
  }, [commitItems]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      summary,
      isQaPreview,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, summary, isQaPreview, addItem, updateQuantity, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
