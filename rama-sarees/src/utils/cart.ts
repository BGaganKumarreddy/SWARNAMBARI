import type { Product } from '../data/products';

export interface CartItem {
  productId: string;
  quantity: number;
}

export type CartItemStatus =
  | 'available'
  | 'out-of-stock'
  | 'unavailable'
  | 'missing';

export interface ResolvedCartItem {
  productId: string;
  quantity: number;
  product?: Product;
  status: CartItemStatus;
  lineSubtotal: number | null;
}

export interface CartOperationResult {
  ok: boolean;
  message: string;
}

export interface CartMutationOutput {
  items: CartItem[];
  result: CartOperationResult;
}

export interface CartSummaryData {
  uniqueCount: number;
  totalQuantity: number;
  purchasableQuantity: number;
  subtotal: number;
  hasUnavailableItems: boolean;
}

export function isValidQuantity(quantity: unknown): quantity is number {
  return (
    typeof quantity === 'number' &&
    Number.isInteger(quantity) &&
    Number.isSafeInteger(quantity) &&
    quantity >= 1
  );
}

export function addCartItem(
  items: CartItem[],
  product: Product | undefined,
  quantity = 1,
): CartMutationOutput {
  if (!product) {
    return {
      items,
      result: { ok: false, message: 'This saree is unavailable.' },
    };
  }

  if (product.inStock === false) {
    return {
      items,
      result: { ok: false, message: 'This saree is currently out of stock.' },
    };
  }

  if (product.inStock !== true) {
    return {
      items,
      result: {
        ok: false,
        message: 'Availability must be confirmed before adding to bag.',
      },
    };
  }

  if (!isValidQuantity(quantity)) {
    return {
      items,
      result: { ok: false, message: 'Please choose a valid quantity.' },
    };
  }

  const existingIndex = items.findIndex(
    (item) => item.productId === product.id,
  );
  const existingQty = existingIndex === -1 ? 0 : items[existingIndex].quantity;
  const nextTotal = existingQty + quantity;

  if (
    typeof product.stockQuantity === 'number' &&
    nextTotal > product.stockQuantity
  ) {
    return {
      items,
      result: {
        ok: false,
        message: 'Requested quantity exceeds available stock.',
      },
    };
  }

  const addedMessage = `Added ${quantity} ${quantity === 1 ? 'saree' : 'sarees'} to your bag`;

  if (existingIndex === -1) {
    return {
      items: [...items, { productId: product.id, quantity }],
      result: { ok: true, message: addedMessage },
    };
  }

  const nextItems = items.map((item, idx) =>
    idx === existingIndex ? { ...item, quantity: nextTotal } : item,
  );

  return {
    items: nextItems,
    result: { ok: true, message: addedMessage },
  };
}

export function updateCartItemQuantity(
  items: CartItem[],
  productId: string,
  nextQuantity: number,
  product: Product | undefined,
): CartMutationOutput {
  if (!isValidQuantity(nextQuantity)) {
    return {
      items,
      result: { ok: false, message: 'Minimum quantity is 1.' },
    };
  }

  const currentItem = items.find((item) => item.productId === productId);
  if (!currentItem) {
    return {
      items,
      result: { ok: false, message: 'Item not found in bag.' },
    };
  }

  // Allow decreasing an unavailable item's quantity, but block increasing it.
  if (nextQuantity > currentItem.quantity && product?.inStock !== true) {
    return {
      items,
      result: {
        ok: false,
        message: 'Cannot increase quantity for an unavailable saree.',
      },
    };
  }

  if (
    nextQuantity > currentItem.quantity &&
    typeof product?.stockQuantity === 'number' &&
    nextQuantity > product.stockQuantity
  ) {
    return {
      items,
      result: {
        ok: false,
        message: 'Requested quantity exceeds available stock.',
      },
    };
  }

  return {
    items: items.map((item) =>
      item.productId === productId ? { ...item, quantity: nextQuantity } : item,
    ),
    result: { ok: true, message: 'Quantity updated' },
  };
}

export function removeCartItem(
  items: CartItem[],
  productId: string,
): CartItem[] {
  return items.filter((item) => item.productId !== productId);
}

export function resolveCartItems(
  items: CartItem[],
  productPool: Product[],
): ResolvedCartItem[] {
  const byId = new Map(productPool.map((product) => [product.id, product]));

  return items.map((item) => {
    const product = byId.get(item.productId);

    if (!product) {
      return {
        productId: item.productId,
        quantity: item.quantity,
        status: 'missing',
        lineSubtotal: null,
      };
    }

    if (product.inStock === false) {
      return {
        productId: item.productId,
        quantity: item.quantity,
        product,
        status: 'out-of-stock',
        lineSubtotal: null,
      };
    }

    if (product.inStock !== true) {
      return {
        productId: item.productId,
        quantity: item.quantity,
        product,
        status: 'unavailable',
        lineSubtotal: null,
      };
    }

    return {
      productId: item.productId,
      quantity: item.quantity,
      product,
      status: 'available',
      lineSubtotal: product.price * item.quantity,
    };
  });
}

export function summarizeCart(
  resolvedItems: ResolvedCartItem[],
): CartSummaryData {
  let totalQuantity = 0;
  let purchasableQuantity = 0;
  let subtotal = 0;
  let hasUnavailableItems = false;

  for (const item of resolvedItems) {
    totalQuantity += item.quantity;
    if (item.status === 'available' && item.lineSubtotal !== null) {
      purchasableQuantity += item.quantity;
      subtotal += item.lineSubtotal;
    } else {
      hasUnavailableItems = true;
    }
  }

  return {
    uniqueCount: resolvedItems.length,
    totalQuantity,
    purchasableQuantity,
    subtotal,
    hasUnavailableItems,
  };
}
