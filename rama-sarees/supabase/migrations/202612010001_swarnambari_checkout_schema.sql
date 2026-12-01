-- ============================================================================
-- SWARNAMBARI — Milestone A: Checkout, Inventory, Payment & Order Schema
-- Targets: Supabase PostgreSQL (RLS-enforced, Edge Function service_role writes)
-- Approved Policies:
--   * Prepaid online only via Razorpay (INR paise integer arithmetic)
--   * Live Shiprocket courier rates calculated server-side
--   * GST calculated separately per product gst_rate_bps at checkout
--   * Manual dispatch trigger by staff after inspection & packing
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── Helper: Timestamp Maintenance ───────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ── Admin Access Table & Helper ─────────────────────────────────────────────

CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'admin', 'staff')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- ── Customers & Addresses ───────────────────────────────────────────────────

CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email text NOT NULL CHECK (position('@' IN email) > 1),
  phone text NOT NULL CHECK (char_length(regexp_replace(phone, '\D', '', 'g')) BETWEEN 10 AND 15),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_customers_email_lower ON public.customers (lower(email));
CREATE INDEX idx_customers_phone ON public.customers (phone);

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  label text,
  recipient_name text NOT NULL CHECK (char_length(trim(recipient_name)) >= 2),
  phone text NOT NULL CHECK (char_length(regexp_replace(phone, '\D', '', 'g')) BETWEEN 10 AND 15),
  line1 text NOT NULL CHECK (char_length(trim(line1)) >= 3),
  line2 text,
  landmark text,
  city text NOT NULL CHECK (char_length(trim(city)) >= 2),
  state text NOT NULL CHECK (char_length(trim(state)) >= 2),
  pincode char(6) NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  country text NOT NULL DEFAULT 'India',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_addresses_customer_id ON public.addresses (customer_id);

CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── Products, Variants & Inventory ──────────────────────────────────────────

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  sku_prefix text UNIQUE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  category text NOT NULL CHECK (category IN ('silk', 'cotton', 'festive', 'everyday')),
  description text,
  price_paise integer NOT NULL CHECK (price_paise >= 0),
  gst_rate_bps integer NOT NULL DEFAULT 0 CHECK (gst_rate_bps >= 0 AND gst_rate_bps <= 10000),
  weight_grams integer CHECK (weight_grams IS NULL OR weight_grams > 0),
  length_cm numeric(6,2) CHECK (length_cm IS NULL OR length_cm > 0),
  breadth_cm numeric(6,2) CHECK (breadth_cm IS NULL OR breadth_cm > 0),
  height_cm numeric(6,2) CHECK (height_cm IS NULL OR height_cm > 0),
  colour text,
  fabric text,
  occasion text,
  specifications jsonb NOT NULL DEFAULT '{}'::jsonb,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_bestseller boolean NOT NULL DEFAULT false,
  is_new_arrival boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  published_at date,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_products_active_category ON public.products (is_active, category);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku text NOT NULL UNIQUE CHECK (char_length(trim(sku)) >= 2),
  title text NOT NULL DEFAULT 'Standard Saree',
  price_paise_override integer CHECK (price_paise_override IS NULL OR price_paise_override >= 0),
  weight_grams_override integer CHECK (weight_grams_override IS NULL OR weight_grams_override > 0),
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_product_variants_product_id ON public.product_variants (product_id);

CREATE TRIGGER trg_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.inventory (
  variant_id uuid PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE CASCADE,
  on_hand integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_inventory_not_oversold CHECK (on_hand >= reserved)
);

CREATE TRIGGER trg_inventory_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Public read-only view exposing safe stock availability without exposing internal ledgers
CREATE OR REPLACE VIEW public.public_catalogue_variants AS
SELECT
  p.id AS product_id,
  p.slug,
  p.name,
  p.category,
  p.description,
  COALESCE(v.price_paise_override, p.price_paise) AS unit_price_paise,
  p.gst_rate_bps,
  p.colour,
  p.fabric,
  p.occasion,
  p.specifications,
  p.images,
  p.is_bestseller,
  p.is_new_arrival,
  p.published_at,
  v.id AS variant_id,
  v.sku,
  v.title AS variant_title,
  GREATEST(0, i.on_hand - i.reserved) AS available_quantity,
  (i.on_hand - i.reserved) > 0 AS in_stock
FROM public.products p
JOIN public.product_variants v ON v.product_id = p.id
JOIN public.inventory i ON i.variant_id = v.id
WHERE p.is_active = true AND v.is_active = true;

GRANT SELECT ON public.public_catalogue_variants TO anon, authenticated;

-- ── Orders, Line Items & Reservations ───────────────────────────────────────

CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1001;

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  idempotency_key uuid NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  tracking_token_hash text NOT NULL,
  shipping_address jsonb NOT NULL,
  billing_address jsonb,
  shipping_courier_id text,
  shipping_courier_name text,
  subtotal_paise integer NOT NULL CHECK (subtotal_paise >= 0),
  shipping_paise integer NOT NULL CHECK (shipping_paise >= 0),
  tax_paise integer NOT NULL CHECK (tax_paise >= 0),
  total_paise integer NOT NULL CHECK (total_paise = subtotal_paise + shipping_paise + tax_paise),
  currency char(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  payment_method text NOT NULL DEFAULT 'razorpay_prepaid' CHECK (payment_method = 'razorpay_prepaid'),
  status text NOT NULL DEFAULT 'pending_payment' CHECK (
    status IN (
      'pending_payment',
      'paid',
      'confirmed',
      'packed',
      'shipped',
      'in_transit',
      'out_for_delivery',
      'delivered',
      'payment_failed',
      'expired',
      'cancelled',
      'refund_pending',
      'refunded',
      'rto_initiated'
    )
  ),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_orders_customer_id ON public.orders (customer_id);
CREATE INDEX idx_orders_auth_user_id ON public.orders (auth_user_id);
CREATE INDEX idx_orders_status_created ON public.orders (status, created_at DESC);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  sku_snapshot text NOT NULL,
  name_snapshot text NOT NULL,
  variant_title_snapshot text NOT NULL,
  unit_price_paise integer NOT NULL CHECK (unit_price_paise >= 0),
  gst_rate_bps_snapshot integer NOT NULL DEFAULT 0 CHECK (gst_rate_bps_snapshot >= 0 AND gst_rate_bps_snapshot <= 10000),
  quantity integer NOT NULL CHECK (quantity > 0),
  line_subtotal_paise integer NOT NULL CHECK (line_subtotal_paise = unit_price_paise * quantity),
  line_tax_paise integer NOT NULL CHECK (line_tax_paise >= 0),
  line_total_paise integer NOT NULL CHECK (line_total_paise = line_subtotal_paise + line_tax_paise)
);

CREATE INDEX idx_order_items_order_id ON public.order_items (order_id);

CREATE TABLE public.inventory_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'committed', 'released', 'expired')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (order_id, variant_id)
);

CREATE INDEX idx_inventory_reservations_active_exp
  ON public.inventory_reservations (expires_at)
  WHERE status = 'active';

CREATE TRIGGER trg_inventory_reservations_updated_at
  BEFORE UPDATE ON public.inventory_reservations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── Payments, Shipments, Audit History & Webhooks ───────────────────────────

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'razorpay' CHECK (provider = 'razorpay'),
  razorpay_order_id text NOT NULL UNIQUE,
  razorpay_payment_id text UNIQUE,
  razorpay_signature text,
  amount_paise integer NOT NULL CHECK (amount_paise >= 0),
  currency char(3) NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status text NOT NULL DEFAULT 'created' CHECK (
    status IN ('created', 'authorized', 'captured', 'failed', 'refund_pending', 'refunded')
  ),
  method text,
  failure_reason text,
  raw_event jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_payments_order_id ON public.payments (order_id);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'shiprocket' CHECK (provider = 'shiprocket'),
  shiprocket_order_id text UNIQUE,
  shiprocket_shipment_id text UNIQUE,
  awb_code text UNIQUE,
  courier_name text,
  tracking_url text,
  label_url text,
  status text NOT NULL DEFAULT 'pending_dispatch' CHECK (
    status IN (
      'pending_dispatch',
      'created',
      'awb_assigned',
      'pickup_scheduled',
      'picked_up',
      'in_transit',
      'out_for_delivery',
      'delivered',
      'rto_initiated',
      'rto_delivered',
      'cancelled'
    )
  ),
  dispatched_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  pickup_scheduled_at timestamptz,
  delivered_at timestamptz,
  raw_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_shipments_order_id ON public.shipments (order_id);

CREATE TRIGGER trg_shipments_updated_at
  BEFORE UPDATE ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('system', 'customer', 'webhook', 'admin')),
  actor_id text,
  note text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_order_status_history_order_id
  ON public.order_status_history (order_id, created_at ASC);

CREATE TABLE public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('razorpay', 'shiprocket')),
  event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  signature_valid boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- ── Row-Level Security (Strict Fail-Closed) ─────────────────────────────────

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

-- Public active catalogue reads
CREATE POLICY products_public_read ON public.products
  FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_admin());

CREATE POLICY variants_public_read ON public.product_variants
  FOR SELECT TO anon, authenticated
  USING (
    public.is_admin()
    OR (
      is_active = true
      AND EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = product_variants.product_id AND p.is_active = true
      )
    )
  );

-- Authenticated customer self-access (no anonymous access to PII/orders/ledgers)
CREATE POLICY customers_self_read ON public.customers
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

CREATE POLICY addresses_self_read ON public.addresses
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = addresses.customer_id AND c.auth_user_id = auth.uid()
    )
  );

CREATE POLICY addresses_self_write ON public.addresses
  FOR ALL TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = addresses.customer_id AND c.auth_user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = addresses.customer_id AND c.auth_user_id = auth.uid()
    )
  );

CREATE POLICY orders_self_read ON public.orders
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

CREATE POLICY order_items_self_read ON public.order_items
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id AND o.auth_user_id = auth.uid()
    )
  );

CREATE POLICY payments_self_read ON public.payments
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = payments.order_id AND o.auth_user_id = auth.uid()
    )
  );

CREATE POLICY shipments_self_read ON public.shipments
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = shipments.order_id AND o.auth_user_id = auth.uid()
    )
  );

CREATE POLICY history_self_read ON public.order_status_history
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_status_history.order_id AND o.auth_user_id = auth.uid()
    )
  );

-- Admin read policies on internal tables (all writes go via service_role RPCs/Edge Functions)
CREATE POLICY inventory_admin_read ON public.inventory
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY reservations_admin_read ON public.inventory_reservations
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY webhooks_admin_read ON public.webhook_events
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY admin_users_self_read ON public.admin_users
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- ── Atomic Inventory & Order RPCs (Strictly service_role callable) ──────────

CREATE OR REPLACE FUNCTION public.create_reserved_order(
  p_idempotency_key uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_auth_user_id uuid,
  p_tracking_token_hash text,
  p_shipping_address jsonb,
  p_billing_address jsonb,
  p_items jsonb, -- Array of { "variant_id": uuid, "quantity": int }
  p_shipping_paise integer,
  p_shipping_courier_id text DEFAULT NULL,
  p_shipping_courier_name text DEFAULT NULL,
  p_reservation_ttl_minutes integer DEFAULT 15
)
RETURNS TABLE (
  order_id uuid,
  order_number text,
  subtotal_paise integer,
  shipping_paise integer,
  tax_paise integer,
  total_paise integer,
  is_duplicate boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_order public.orders%ROWTYPE;
  v_customer_id uuid;
  v_order_id uuid;
  v_order_number text;
  v_subtotal integer := 0;
  v_tax integer := 0;
  v_total integer := 0;
  v_expires_at timestamptz;
  v_item record;
  v_line_sub integer;
  v_line_tax integer;
BEGIN
  IF p_shipping_paise IS NULL OR p_shipping_paise < 0 THEN
    RAISE EXCEPTION 'Invalid shipping_paise';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order items cannot be empty';
  END IF;

  -- 1. Idempotency check
  SELECT * INTO v_existing_order
  FROM public.orders
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN QUERY SELECT
      v_existing_order.id,
      v_existing_order.order_number,
      v_existing_order.subtotal_paise,
      v_existing_order.shipping_paise,
      v_existing_order.tax_paise,
      v_existing_order.total_paise,
      true;
    RETURN;
  END IF;

  -- 2. Resolve or create customer
  IF p_auth_user_id IS NOT NULL THEN
    SELECT id INTO v_customer_id
    FROM public.customers
    WHERE auth_user_id = p_auth_user_id;
  END IF;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (auth_user_id, full_name, email, phone)
    VALUES (p_auth_user_id, trim(p_customer_name), lower(trim(p_customer_email)), trim(p_customer_phone))
    RETURNING id INTO v_customer_id;
  END IF;

  v_expires_at := timezone('utc', now()) + make_interval(mins => GREATEST(1, COALESCE(p_reservation_ttl_minutes, 15)));
  v_order_number := 'SWB-' || to_char(timezone('Asia/Kolkata', now()), 'YYYYMMDD') || '-' || lpad(nextval('public.order_number_seq')::text, 5, '0');

  -- 3. Validate aggregated item quantities & lock inventory rows deterministically
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_items) AS elem
    WHERE (elem->>'quantity')::integer <= 0
  ) THEN
    RAISE EXCEPTION 'All item quantities must be positive';
  END IF;

  IF (
    SELECT COUNT(DISTINCT (elem->>'variant_id')::uuid)
    FROM jsonb_array_elements(p_items) AS elem
  ) <> (
    SELECT COUNT(*)
    FROM (
      SELECT DISTINCT (elem->>'variant_id')::uuid AS variant_id
      FROM jsonb_array_elements(p_items) AS elem
    ) r
    JOIN public.product_variants v ON v.id = r.variant_id
    JOIN public.inventory i ON i.variant_id = v.id
  ) THEN
    RAISE EXCEPTION 'One or more requested saree variants were not found';
  END IF;

  FOR v_item IN
    WITH req_items AS (
      SELECT
        (elem->>'variant_id')::uuid AS variant_id,
        SUM((elem->>'quantity')::integer)::integer AS qty
      FROM jsonb_array_elements(p_items) AS elem
      GROUP BY 1
    )
    SELECT
      r.variant_id,
      r.qty,
      v.product_id,
      v.sku,
      v.title AS variant_title,
      p.name AS product_name,
      COALESCE(v.price_paise_override, p.price_paise) AS unit_price_paise,
      p.gst_rate_bps,
      p.is_active AS product_active,
      v.is_active AS variant_active,
      i.on_hand,
      i.reserved
    FROM req_items r
    JOIN public.product_variants v ON v.id = r.variant_id
    JOIN public.products p ON p.id = v.product_id
    JOIN public.inventory i ON i.variant_id = v.id
    ORDER BY r.variant_id ASC
    FOR UPDATE OF i
  LOOP
    IF NOT v_item.product_active OR NOT v_item.variant_active THEN
      RAISE EXCEPTION 'Product SKU % is no longer available', v_item.sku;
    END IF;

    IF (v_item.on_hand - v_item.reserved) < v_item.qty THEN
      RAISE EXCEPTION 'Insufficient stock for SKU % (available: %, requested: %)',
        v_item.sku, GREATEST(0, v_item.on_hand - v_item.reserved), v_item.qty;
    END IF;

    v_line_sub := v_item.unit_price_paise * v_item.qty;
    v_line_tax := ROUND((v_line_sub::numeric * v_item.gst_rate_bps) / 10000.0)::integer;
    v_subtotal := v_subtotal + v_line_sub;
    v_tax := v_tax + v_line_tax;
  END LOOP;

  v_total := v_subtotal + p_shipping_paise + v_tax;

  -- 4. Create pending_payment order
  INSERT INTO public.orders (
    order_number,
    idempotency_key,
    customer_id,
    auth_user_id,
    tracking_token_hash,
    shipping_address,
    billing_address,
    shipping_courier_id,
    shipping_courier_name,
    subtotal_paise,
    shipping_paise,
    tax_paise,
    total_paise,
    status
  )
  VALUES (
    v_order_number,
    p_idempotency_key,
    v_customer_id,
    p_auth_user_id,
    p_tracking_token_hash,
    p_shipping_address,
    p_billing_address,
    p_shipping_courier_id,
    p_shipping_courier_name,
    v_subtotal,
    p_shipping_paise,
    v_tax,
    v_total,
    'pending_payment'
  )
  RETURNING id INTO v_order_id;

  -- 5. Insert immutable order_items, reserve inventory, and record reservation rows
  FOR v_item IN
    WITH req_items AS (
      SELECT
        (elem->>'variant_id')::uuid AS variant_id,
        SUM((elem->>'quantity')::integer)::integer AS qty
      FROM jsonb_array_elements(p_items) AS elem
      GROUP BY 1
    )
    SELECT
      r.variant_id,
      r.qty,
      v.product_id,
      v.sku,
      v.title AS variant_title,
      p.name AS product_name,
      COALESCE(v.price_paise_override, p.price_paise) AS unit_price_paise,
      p.gst_rate_bps
    FROM req_items r
    JOIN public.product_variants v ON v.id = r.variant_id
    JOIN public.products p ON p.id = v.product_id
    ORDER BY r.variant_id ASC
  LOOP
    v_line_sub := v_item.unit_price_paise * v_item.qty;
    v_line_tax := ROUND((v_line_sub::numeric * v_item.gst_rate_bps) / 10000.0)::integer;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      variant_id,
      sku_snapshot,
      name_snapshot,
      variant_title_snapshot,
      unit_price_paise,
      gst_rate_bps_snapshot,
      quantity,
      line_subtotal_paise,
      line_tax_paise,
      line_total_paise
    )
    VALUES (
      v_order_id,
      v_item.product_id,
      v_item.variant_id,
      v_item.sku,
      v_item.product_name,
      v_item.variant_title,
      v_item.unit_price_paise,
      v_item.gst_rate_bps,
      v_item.qty,
      v_line_sub,
      v_line_tax,
      v_line_sub + v_line_tax
    );

    UPDATE public.inventory
    SET reserved = reserved + v_item.qty
    WHERE variant_id = v_item.variant_id;

    INSERT INTO public.inventory_reservations (order_id, variant_id, quantity, status, expires_at)
    VALUES (v_order_id, v_item.variant_id, v_item.qty, 'active', v_expires_at);
  END LOOP;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, actor_type, note)
  VALUES (v_order_id, NULL, 'pending_payment', 'system', 'Inventory reserved pending Razorpay payment');

  RETURN QUERY SELECT v_order_id, v_order_number, v_subtotal, p_shipping_paise, v_tax, v_total, false;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_paid_order(
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_razorpay_signature text DEFAULT NULL,
  p_method text DEFAULT NULL,
  p_actor_type text DEFAULT 'webhook',
  p_raw_event jsonb DEFAULT NULL
)
RETURNS TABLE (
  order_id uuid,
  order_number text,
  resulting_status text,
  already_settled boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_can_reacquire boolean := true;
  v_res record;
BEGIN
  SELECT * INTO v_payment
  FROM public.payments
  WHERE razorpay_order_id = p_razorpay_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment record not found for razorpay_order_id %', p_razorpay_order_id;
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = v_payment.order_id
  FOR UPDATE;

  IF v_payment.status = 'captured' OR v_order.status IN ('paid', 'confirmed', 'packed', 'shipped', 'in_transit', 'out_for_delivery', 'delivered') THEN
    RETURN QUERY SELECT v_order.id, v_order.order_number, v_order.status, true;
    RETURN;
  END IF;

  -- Lock inventory rows deterministically
  FOR v_res IN
    SELECT ir.*, i.on_hand, i.reserved
    FROM public.inventory_reservations ir
    JOIN public.inventory i ON i.variant_id = ir.variant_id
    WHERE ir.order_id = v_order.id
    ORDER BY ir.variant_id ASC
    FOR UPDATE OF ir, i
  LOOP
    IF v_res.status = 'active' THEN
      -- Reservation intact: commit and deduct stock
      UPDATE public.inventory
      SET on_hand = on_hand - v_res.quantity,
          reserved = reserved - v_res.quantity
      WHERE variant_id = v_res.variant_id;

      UPDATE public.inventory_reservations
      SET status = 'committed'
      WHERE id = v_res.id;
    ELSIF v_res.status IN ('expired', 'released') THEN
      -- Late-webhook race: re-verify available stock before deciding fulfillment vs refund
      IF (v_res.on_hand - v_res.reserved) < v_res.quantity THEN
        v_can_reacquire := false;
      END IF;
    END IF;
  END LOOP;

  -- Handle late-payment reacquisition or oversold refund_pending transition
  IF EXISTS (
    SELECT 1 FROM public.inventory_reservations
    WHERE order_id = v_order.id AND status IN ('expired', 'released')
  ) THEN
    IF v_can_reacquire THEN
      FOR v_res IN
        SELECT * FROM public.inventory_reservations
        WHERE order_id = v_order.id AND status IN ('expired', 'released')
        ORDER BY variant_id ASC
      LOOP
        UPDATE public.inventory
        SET on_hand = on_hand - v_res.quantity
        WHERE variant_id = v_res.variant_id;

        UPDATE public.inventory_reservations
        SET status = 'committed'
        WHERE id = v_res.id;
      END LOOP;
    ELSE
      UPDATE public.payments
      SET razorpay_payment_id = COALESCE(razorpay_payment_id, p_razorpay_payment_id),
          razorpay_signature = COALESCE(razorpay_signature, p_razorpay_signature),
          status = 'captured',
          method = COALESCE(method, p_method),
          raw_event = COALESCE(p_raw_event, raw_event)
      WHERE id = v_payment.id;

      UPDATE public.orders
      SET status = 'refund_pending'
      WHERE id = v_order.id;

      INSERT INTO public.order_status_history (order_id, from_status, to_status, actor_type, note)
      VALUES (v_order.id, v_order.status, 'refund_pending', p_actor_type, 'Payment captured after reservation expiry and item sold out; refund required');

      RETURN QUERY SELECT v_order.id, v_order.order_number, 'refund_pending'::text, false;
      RETURN;
    END IF;
  END IF;

  UPDATE public.payments
  SET razorpay_payment_id = COALESCE(razorpay_payment_id, p_razorpay_payment_id),
      razorpay_signature = COALESCE(razorpay_signature, p_razorpay_signature),
      status = 'captured',
      method = COALESCE(method, p_method),
      raw_event = COALESCE(p_raw_event, raw_event)
  WHERE id = v_payment.id;

  UPDATE public.orders
  SET status = 'paid'
  WHERE id = v_order.id;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, actor_type, note)
  VALUES (v_order.id, v_order.status, 'paid', p_actor_type, 'Razorpay payment captured and inventory committed');

  RETURN QUERY SELECT v_order.id, v_order.order_number, 'paid'::text, false;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_order_reservation(
  p_order_id uuid,
  p_target_status text DEFAULT 'cancelled',
  p_actor_type text DEFAULT 'system',
  p_note text DEFAULT 'Reservation released'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_res record;
BEGIN
  IF p_target_status NOT IN ('payment_failed', 'expired', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid release target status %', p_target_status;
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR v_order.status <> 'pending_payment' THEN
    RETURN;
  END IF;

  FOR v_res IN
    SELECT * FROM public.inventory_reservations
    WHERE order_id = p_order_id AND status = 'active'
    ORDER BY variant_id ASC
    FOR UPDATE
  LOOP
    UPDATE public.inventory
    SET reserved = reserved - v_res.quantity
    WHERE variant_id = v_res.variant_id;

    UPDATE public.inventory_reservations
    SET status = CASE WHEN p_target_status = 'expired' THEN 'expired' ELSE 'released' END
    WHERE id = v_res.id;
  END LOOP;

  UPDATE public.orders
  SET status = p_target_status
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, actor_type, note)
  VALUES (p_order_id, v_order.status, p_target_status, p_actor_type, p_note);
END;
$$;

CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
  v_order_id uuid;
BEGIN
  FOR v_order_id IN
    SELECT DISTINCT ir.order_id
    FROM public.inventory_reservations ir
    JOIN public.orders o ON o.id = ir.order_id
    WHERE ir.status = 'active'
      AND ir.expires_at < timezone('utc', now())
      AND o.status = 'pending_payment'
  LOOP
    PERFORM public.release_order_reservation(
      v_order_id,
      'expired',
      'system',
      'Reservation expired automatically after payment window'
    );
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Restrict sensitive mutating RPC execution strictly to backend service_role
REVOKE ALL ON FUNCTION public.create_reserved_order(uuid, text, text, text, uuid, text, jsonb, jsonb, jsonb, integer, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_reserved_order(uuid, text, text, text, uuid, text, jsonb, jsonb, jsonb, integer, text, text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.finalize_paid_order(text, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_paid_order(text, text, text, text, text, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.release_order_reservation(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_order_reservation(uuid, text, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.release_expired_reservations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_reservations() TO service_role;
