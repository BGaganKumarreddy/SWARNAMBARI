import { createContext, useContext } from 'react';
import type { Product } from '../data/products';
import type {
  CartOperationResult,
  CartSummaryData,
  ResolvedCartItem,
} from '../utils/cart';

export interface CartContextValue {
  items: ResolvedCartItem[];
  summary: CartSummaryData;
  isQaPreview: boolean;
  addItem: (
    product: Product | undefined,
    quantity?: number,
  ) => CartOperationResult;
  updateQuantity: (
    productId: string,
    nextQuantity: number,
  ) => CartOperationResult;
  removeItem: (productId: string) => void;
  clearCart: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider.');
  }
  return ctx;
}
