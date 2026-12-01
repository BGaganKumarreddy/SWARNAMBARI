import type { CollectionId } from '../data/collections';

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'payment_failed'
  | 'expired'
  | 'cancelled'
  | 'refund_pending'
  | 'refunded'
  | 'rto_initiated';

export type PaymentStatus =
  | 'created'
  | 'authorized'
  | 'captured'
  | 'failed'
  | 'refund_pending'
  | 'refunded';

export type ShipmentStatus =
  | 'pending_dispatch'
  | 'created'
  | 'awb_assigned'
  | 'pickup_scheduled'
  | 'picked_up'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'rto_initiated'
  | 'rto_delivered'
  | 'cancelled';

export interface CheckoutAddress {
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  country: 'India';
}

export interface CatalogueVariantRecord {
  productId: string;
  variantId: string;
  slug: string;
  sku: string;
  name: string;
  variantTitle: string;
  category: CollectionId;
  unitPricePaise: number;
  gstRateBps: number;
  availableQuantity: number;
  inStock: boolean;
}

export interface ShippingQuoteOption {
  courierId: string;
  courierName: string;
  ratePaise: number;
  estimatedDays?: string;
  etd?: string;
}

export interface CreateOrderRequest {
  idempotencyKey: string;
  customer: {
    fullName: string;
    email: string;
    phone: string;
  };
  shippingAddress: CheckoutAddress;
  billingAddress?: CheckoutAddress;
  items: {
    variantId: string;
    quantity: number;
  }[];
  shippingCourierId: string;
}

export interface CreateOrderResponse {
  orderId: string;
  orderNumber: string;
  trackingToken: string;
  razorpayOrderId: string;
  razorpayKeyId: string;
  subtotalPaise: number;
  shippingPaise: number;
  taxPaise: number;
  totalPaise: number;
  currency: 'INR';
  expiresAt: string;
}

export interface OrderTrackingMilestone {
  toStatus: OrderStatus;
  note?: string;
  createdAt: string;
}

export interface GuestOrderTrackingSummary {
  orderNumber: string;
  status: OrderStatus;
  subtotalPaise: number;
  shippingPaise: number;
  taxPaise: number;
  totalPaise: number;
  currency: 'INR';
  items: {
    sku: string;
    name: string;
    variantTitle: string;
    quantity: number;
    lineTotalPaise: number;
  }[];
  shipment?: {
    courierName?: string;
    awbCode?: string;
    trackingUrl?: string;
    status: ShipmentStatus;
  };
  history: OrderTrackingMilestone[];
  createdAt: string;
}
