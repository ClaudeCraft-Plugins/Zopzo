-- ============================================================================
-- ZOPZO INDEPENDENT INDIAN FASHION MARKETPLACE
-- Complete Supabase PostgreSQL Schema, RLS Policies, Triggers & Storage Setup
-- ============================================================================

-- 1. EXTENSIONS & ENUMS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('customer', 'seller', 'admin');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE public.order_status AS ENUM ('pending', 'confirmed', 'shipped', 'cancelled');
  END IF;
END
$$;

-- 2. TABLES

-- 2.1 Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL DEFAULT 'customer',
  full_name text,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Brands (independent Indian fashion labels)
CREATE TABLE IF NOT EXISTS public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  logo_url text,
  description text,
  city text,
  instagram_url text,
  whatsapp_number text,
  contact_email text,
  is_approved boolean NOT NULL DEFAULT false,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_brands_slug ON public.brands(slug);
CREATE INDEX IF NOT EXISTS idx_brands_seller_id ON public.brands(seller_id);
CREATE INDEX IF NOT EXISTS idx_brands_approved_featured ON public.brands(is_approved, is_featured);

-- 2.3 Products (small-batch garments & accessories)
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  description text,
  price numeric(10, 2) NOT NULL CHECK (price > 0),
  category text NOT NULL,
  sizes text[] NOT NULL CHECK (cardinality(sizes) >= 1),
  colors text[] NOT NULL DEFAULT '{}',
  stock_count integer NOT NULL DEFAULT 0 CHECK (stock_count >= 0),
  images text[] NOT NULL CHECK (cardinality(images) >= 1 AND cardinality(images) <= 4),
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.validate_seller_product_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.name IS NULL OR char_length(trim(NEW.name)) < 2 THEN
    RAISE EXCEPTION 'Product name must be at least 2 characters.';
  END IF;
  IF NEW.price IS NULL OR NEW.price <= 0 THEN
    RAISE EXCEPTION 'Product price must be greater than 0 INR.';
  END IF;
  IF NEW.stock_count IS NULL OR NEW.stock_count < 0 THEN
    RAISE EXCEPTION 'Stock quantity must be 0 or greater.';
  END IF;
  IF NEW.sizes IS NULL OR cardinality(NEW.sizes) < 1 THEN
    RAISE EXCEPTION 'Select at least one available size.';
  END IF;
  IF NEW.images IS NULL OR cardinality(NEW.images) < 1 OR cardinality(NEW.images) > 4 THEN
    RAISE EXCEPTION 'Product must have between 1 and 4 images.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_seller_product ON public.products;
CREATE TRIGGER trg_validate_seller_product
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.validate_seller_product_payload();

CREATE INDEX IF NOT EXISTS idx_products_brand_id ON public.products(brand_id);
CREATE INDEX IF NOT EXISTS idx_products_seller_id ON public.products(seller_id);
CREATE INDEX IF NOT EXISTS idx_products_category_price ON public.products(category, price) WHERE is_published = true;

-- 2.4 Orders (direct studio order requests / enquiries)
CREATE SEQUENCE IF NOT EXISTS public.order_code_seq START 1001;

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE DEFAULT ('IND-' || nextval('public.order_code_seq')::text),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  selected_size text NOT NULL,
  selected_color text NOT NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_email text NOT NULL,
  delivery_address text NOT NULL,
  city text NOT NULL,
  pincode text NOT NULL,
  customer_note text,
  status public.order_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_seller_id ON public.orders(seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_brand_id ON public.orders(brand_id);

-- 2.5 Reports & Complaints (customer-submitted product/seller moderation reports)
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL,
  seller_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reporter_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (char_length(trim(reason)) >= 3),
  comment text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_status_created ON public.reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_product_id ON public.reports(product_id);

CREATE OR REPLACE FUNCTION public.populate_report_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prod record;
BEGIN
  SELECT brand_id, seller_id INTO v_prod
  FROM public.products
  WHERE id = NEW.product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reported listing could not be found.';
  END IF;

  NEW.brand_id := v_prod.brand_id;
  NEW.seller_id := v_prod.seller_id;
  NEW.status := 'open';
  NEW.resolved_at := NULL;
  NEW.resolved_by := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_populate_report_metadata ON public.reports;
CREATE TRIGGER trg_populate_report_metadata
  BEFORE INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.populate_report_metadata();

-- 3. HELPER FUNCTIONS & TRIGGERS

-- Automatically create a profile row on auth.users signup (allows customer or seller, never admin)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_role text;
  safe_role public.user_role;
BEGIN
  requested_role := COALESCE(NEW.raw_user_meta_data ->> 'role', 'customer');
  IF requested_role = 'seller' THEN
    safe_role := 'seller';
  ELSE
    safe_role := 'customer';
  END IF;

  INSERT INTO public.profiles (id, role, full_name, email)
  VALUES (
    NEW.id,
    safe_role,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Security-definer admin check (avoids RLS recursion on profiles)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Prevent non-admin users from self-escalating profile role to admin
CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_admin() THEN
    IF NEW.role = 'admin' THEN
      RAISE EXCEPTION 'Only administrators may assign admin role';
    END IF;
    IF OLD.role = 'admin' THEN
      RAISE EXCEPTION 'Only administrators may modify admin role';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_role ON public.profiles;
CREATE TRIGGER trg_guard_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role_change();

CREATE OR REPLACE FUNCTION public.guard_brand_approval_flags()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_approved := false;
      NEW.is_featured := false;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.is_approved := OLD.is_approved;
      NEW.is_featured := OLD.is_featured;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_brand_approval ON public.brands;
CREATE TRIGGER trg_guard_brand_approval
  BEFORE INSERT OR UPDATE ON public.brands
  FOR EACH ROW EXECUTE FUNCTION public.guard_brand_approval_flags();

-- Atomic server-side order request creation (validates stock, locks product row, decrements stock)
CREATE OR REPLACE FUNCTION public.create_order_request(
  p_product_id uuid,
  p_selected_size text,
  p_selected_color text,
  p_quantity integer,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text DEFAULT '',
  p_delivery_address text DEFAULT '',
  p_city text DEFAULT '',
  p_pincode text DEFAULT '',
  p_customer_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product record;
  v_clean_phone text;
  v_clean_pincode text;
  v_clean_email text;
  v_clean_size text;
  v_clean_color text;
  v_order_code text;
  v_order_row public.orders%ROWTYPE;
  v_remaining_stock integer;
BEGIN
  IF p_product_id IS NULL THEN
    RAISE EXCEPTION 'Product reference is required.';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'Quantity must be at least 1.';
  END IF;

  IF p_customer_name IS NULL OR char_length(trim(p_customer_name)) < 2 THEN
    RAISE EXCEPTION 'Please enter your full name.';
  END IF;

  v_clean_phone := regexp_replace(COALESCE(p_customer_phone, ''), '\D', '', 'g');
  IF char_length(v_clean_phone) = 12 AND left(v_clean_phone, 2) = '91' THEN
    v_clean_phone := substr(v_clean_phone, 3);
  ELSIF char_length(v_clean_phone) = 11 AND left(v_clean_phone, 1) = '0' THEN
    v_clean_phone := substr(v_clean_phone, 2);
  END IF;
  IF v_clean_phone !~ '^[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'Please enter a valid 10-digit Indian mobile number.';
  END IF;

  v_clean_email := trim(COALESCE(p_customer_email, ''));
  IF v_clean_email <> '' AND v_clean_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
    RAISE EXCEPTION 'Please enter a valid email address.';
  END IF;

  IF p_delivery_address IS NULL OR char_length(trim(p_delivery_address)) < 8 THEN
    RAISE EXCEPTION 'Please enter a complete delivery address.';
  END IF;

  IF p_city IS NULL OR char_length(trim(p_city)) < 2 THEN
    RAISE EXCEPTION 'Please enter a delivery city.';
  END IF;

  v_clean_pincode := regexp_replace(COALESCE(p_pincode, ''), '\D', '', 'g');
  IF v_clean_pincode !~ '^[1-9][0-9]{5}$' THEN
    RAISE EXCEPTION 'Please enter a valid 6-digit Indian pincode.';
  END IF;

  SELECT
    p.id,
    p.brand_id,
    p.seller_id,
    p.name,
    p.price,
    p.sizes,
    p.colors,
    p.stock_count,
    p.is_published,
    b.name AS brand_name,
    b.slug AS brand_slug,
    b.city AS brand_city,
    b.whatsapp_number AS brand_whatsapp,
    b.contact_email AS brand_email,
    b.is_approved AS brand_approved
  INTO v_product
  FROM public.products p
  JOIN public.brands b ON b.id = p.brand_id
  WHERE p.id = p_product_id
  FOR UPDATE OF p;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This product could not be found.';
  END IF;

  IF NOT v_product.is_published OR NOT v_product.brand_approved THEN
    RAISE EXCEPTION 'This piece is not currently available for order requests.';
  END IF;

  IF v_product.stock_count < p_quantity THEN
    IF v_product.stock_count <= 0 THEN
      RAISE EXCEPTION 'This piece is currently out of stock.';
    ELSE
      RAISE EXCEPTION 'Only % unit(s) left in stock for this piece.', v_product.stock_count;
    END IF;
  END IF;

  v_clean_size := trim(COALESCE(p_selected_size, ''));
  IF v_clean_size = '' OR NOT (v_clean_size = ANY(v_product.sizes)) THEN
    RAISE EXCEPTION 'Please select a valid available size.';
  END IF;

  v_clean_color := COALESCE(NULLIF(trim(p_selected_color), ''), 'Natural');

  UPDATE public.products
  SET stock_count = stock_count - p_quantity
  WHERE id = p_product_id
  RETURNING stock_count INTO v_remaining_stock;

  v_order_code := 'IND-' || nextval('public.order_code_seq')::text;

  INSERT INTO public.orders (
    order_code,
    product_id,
    brand_id,
    seller_id,
    selected_size,
    selected_color,
    quantity,
    customer_name,
    customer_phone,
    customer_email,
    delivery_address,
    city,
    pincode,
    customer_note,
    status
  )
  VALUES (
    v_order_code,
    v_product.id,
    v_product.brand_id,
    v_product.seller_id,
    v_clean_size,
    v_clean_color,
    p_quantity,
    trim(p_customer_name),
    '+91 ' || substr(v_clean_phone, 1, 5) || ' ' || substr(v_clean_phone, 6, 5),
    v_clean_email,
    trim(p_delivery_address),
    trim(p_city),
    v_clean_pincode,
    NULLIF(trim(COALESCE(p_customer_note, '')), ''),
    'pending'
  )
  RETURNING * INTO v_order_row;

  RETURN jsonb_build_object(
    'order_id', v_order_row.id,
    'order_code', v_order_row.order_code,
    'status', v_order_row.status,
    'created_at', v_order_row.created_at,
    'product_id', v_product.id,
    'product_name', v_product.name,
    'unit_price', v_product.price,
    'total_price', (v_product.price * p_quantity),
    'selected_size', v_order_row.selected_size,
    'selected_color', v_order_row.selected_color,
    'quantity', v_order_row.quantity,
    'remaining_stock', v_remaining_stock,
    'brand_id', v_product.brand_id,
    'brand_name', v_product.brand_name,
    'brand_slug', v_product.brand_slug,
    'brand_city', COALESCE(v_product.brand_city, 'India'),
    'brand_whatsapp', COALESCE(v_product.brand_whatsapp, ''),
    'brand_email', COALESCE(v_product.brand_email, ''),
    'customer_name', v_order_row.customer_name,
    'customer_phone', v_order_row.customer_phone,
    'customer_email', v_order_row.customer_email,
    'delivery_address', v_order_row.delivery_address,
    'city', v_order_row.city,
    'pincode', v_order_row.pincode,
    'customer_note', COALESCE(v_order_row.customer_note, '')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_request(uuid, text, text, integer, text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_request(uuid, text, text, integer, text, text, text, text, text, text, text) TO anon, authenticated;

-- Automatically restore (or re-allocate) product stock when seller updates order status
CREATE OR REPLACE FUNCTION public.sync_stock_on_order_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_stock integer;
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.order_code IS DISTINCT FROM OLD.order_code
      OR NEW.product_id IS DISTINCT FROM OLD.product_id
      OR NEW.brand_id IS DISTINCT FROM OLD.brand_id
      OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
      OR NEW.quantity IS DISTINCT FROM OLD.quantity
      OR NEW.selected_size IS DISTINCT FROM OLD.selected_size
      OR NEW.selected_color IS DISTINCT FROM OLD.selected_color THEN
      RAISE EXCEPTION 'Only order status may be updated.';
    END IF;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF OLD.status <> 'cancelled' AND NEW.status = 'cancelled' THEN
      UPDATE public.products
      SET stock_count = stock_count + OLD.quantity
      WHERE id = OLD.product_id;
    ELSIF OLD.status = 'cancelled' AND NEW.status <> 'cancelled' THEN
      SELECT stock_count INTO v_current_stock
      FROM public.products
      WHERE id = OLD.product_id
      FOR UPDATE;

      IF v_current_stock IS NULL OR v_current_stock < OLD.quantity THEN
        RAISE EXCEPTION 'Insufficient stock to reactivate this cancelled order.';
      END IF;

      UPDATE public.products
      SET stock_count = stock_count - OLD.quantity
      WHERE id = OLD.product_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_stock_on_order_status ON public.orders;
CREATE TRIGGER trg_sync_stock_on_order_status
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.sync_stock_on_order_status_change();

-- 4. ROW-LEVEL SECURITY (RLS) POLICIES

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- 4.1 Profiles Policies
DROP POLICY IF EXISTS "Users can view own profile or admin can view all" ON public.profiles;
CREATE POLICY "Users can view own profile or admin can view all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can insert own non-admin profile" ON public.profiles;
CREATE POLICY "Users can insert own non-admin profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role IN ('customer', 'seller'));

DROP POLICY IF EXISTS "Users can update own profile or admin can update" ON public.profiles;
CREATE POLICY "Users can update own profile or admin can update"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- 4.2 Brands Policies
DROP POLICY IF EXISTS "Public can view approved brands" ON public.brands;
CREATE POLICY "Public can view approved brands"
  ON public.brands FOR SELECT
  USING (is_approved = true);

DROP POLICY IF EXISTS "Sellers can view own brand and admins view all" ON public.brands;
CREATE POLICY "Sellers can view own brand and admins view all"
  ON public.brands FOR SELECT
  USING (auth.uid() = seller_id OR public.is_admin());

DROP POLICY IF EXISTS "Sellers can insert their own brand" ON public.brands;
CREATE POLICY "Sellers can insert their own brand"
  ON public.brands FOR INSERT
  WITH CHECK (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Sellers can update own brand or admin" ON public.brands;
CREATE POLICY "Sellers can update own brand or admin"
  ON public.brands FOR UPDATE
  USING (auth.uid() = seller_id OR public.is_admin())
  WITH CHECK (auth.uid() = seller_id OR public.is_admin());

DROP POLICY IF EXISTS "Sellers can delete own brand or admin" ON public.brands;
CREATE POLICY "Sellers can delete own brand or admin"
  ON public.brands FOR DELETE
  USING (auth.uid() = seller_id OR public.is_admin());

-- 4.3 Products Policies
DROP POLICY IF EXISTS "Public can view published products of approved brands" ON public.products;
CREATE POLICY "Public can view published products of approved brands"
  ON public.products FOR SELECT
  USING (
    is_published = true
    AND EXISTS (
      SELECT 1
      FROM public.brands b
      WHERE b.id = products.brand_id
        AND b.is_approved = true
    )
  );

DROP POLICY IF EXISTS "Sellers can view own products or admin" ON public.products;
CREATE POLICY "Sellers can view own products or admin"
  ON public.products FOR SELECT
  USING (auth.uid() = seller_id OR public.is_admin());

DROP POLICY IF EXISTS "Sellers can insert own products" ON public.products;
CREATE POLICY "Sellers can insert own products"
  ON public.products FOR INSERT
  WITH CHECK (
    auth.uid() = seller_id
    AND EXISTS (
      SELECT 1
      FROM public.brands b
      WHERE b.id = products.brand_id
        AND b.seller_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Sellers can update own products or admin" ON public.products;
CREATE POLICY "Sellers can update own products or admin"
  ON public.products FOR UPDATE
  USING (auth.uid() = seller_id OR public.is_admin())
  WITH CHECK (auth.uid() = seller_id OR public.is_admin());

DROP POLICY IF EXISTS "Sellers can delete own products or admin" ON public.products;
CREATE POLICY "Sellers can delete own products or admin"
  ON public.products FOR DELETE
  USING (auth.uid() = seller_id OR public.is_admin());

-- 4.4 Orders Policies (Private customer PII strictly protected)
-- NEVER allow public SELECT on orders. Only matching seller_id or admin may SELECT/UPDATE.
DROP POLICY IF EXISTS "Sellers can view own orders and admins view all" ON public.orders;
CREATE POLICY "Sellers can view own orders and admins view all"
  ON public.orders FOR SELECT
  USING (auth.uid() = seller_id OR public.is_admin());

DROP POLICY IF EXISTS "Sellers can update own order status or admin" ON public.orders;
CREATE POLICY "Sellers can update own order status or admin"
  ON public.orders FOR UPDATE
  USING (auth.uid() = seller_id OR public.is_admin())
  WITH CHECK (auth.uid() = seller_id OR public.is_admin());

DROP POLICY IF EXISTS "Customers can submit pending order requests for approved products" ON public.orders;
DROP POLICY IF EXISTS "Orders must be created via create_order_request RPC" ON public.orders;
CREATE POLICY "Orders must be created via create_order_request RPC"
  ON public.orders FOR INSERT
  WITH CHECK (false);

-- 4.5 Reports Policies (Public insert for published products; strictly admin-only read & resolve)
DROP POLICY IF EXISTS "Public can submit product reports" ON public.reports;
CREATE POLICY "Public can submit product reports"
  ON public.reports FOR INSERT
  WITH CHECK (
    status = 'open'
    AND (reporter_user_id IS NULL OR reporter_user_id = auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.products p
      JOIN public.brands b ON b.id = p.brand_id
      WHERE p.id = reports.product_id
        AND p.is_published = true
        AND b.is_approved = true
    )
  );

DROP POLICY IF EXISTS "Only admins can view reports" ON public.reports;
CREATE POLICY "Only admins can view reports"
  ON public.reports FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Only admins can update reports" ON public.reports;
CREATE POLICY "Only admins can update reports"
  ON public.reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Only admins can delete reports" ON public.reports;
CREATE POLICY "Only admins can delete reports"
  ON public.reports FOR DELETE
  USING (public.is_admin());

-- 5. SUPABASE STORAGE BUCKETS & POLICIES

INSERT INTO storage.buckets (id, name, public)
VALUES ('brand-logos', 'brand-logos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Public read access for brand logos & product images
DROP POLICY IF EXISTS "Public read access for brand logos" ON storage.objects;
CREATE POLICY "Public read access for brand logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'brand-logos');

DROP POLICY IF EXISTS "Public read access for product images" ON storage.objects;
CREATE POLICY "Public read access for product images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

-- Authenticated sellers can upload/update/delete inside their own user folder (<uid>/...)
DROP POLICY IF EXISTS "Authenticated sellers upload brand logos" ON storage.objects;
CREATE POLICY "Authenticated sellers upload brand logos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'brand-logos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Authenticated sellers update own brand logos" ON storage.objects;
CREATE POLICY "Authenticated sellers update own brand logos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'brand-logos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Authenticated sellers delete own brand logos" ON storage.objects;
CREATE POLICY "Authenticated sellers delete own brand logos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'brand-logos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Authenticated sellers upload product images" ON storage.objects;
CREATE POLICY "Authenticated sellers upload product images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Authenticated sellers update own product images" ON storage.objects;
CREATE POLICY "Authenticated sellers update own product images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Authenticated sellers delete own product images" ON storage.objects;
CREATE POLICY "Authenticated sellers delete own product images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
