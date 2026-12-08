export type NavTab = 'home' | 'discover' | 'brands' | 'account' | 'product' | 'admin';

export type PriceRangeKey =
  | 'all'
  | 'under-1500'
  | '1500-3500'
  | '3500-6000'
  | 'above-6000'
  | 'custom';

export type SortOption = 'newest' | 'price-asc' | 'price-desc';

export interface Brand {
  id: string;
  slug: string;
  seller_id: string;
  name: string;
  origin: string;
  founded: string;
  tagline: string;
  craftFocus: string;
  story: string;
  monogram: string;
  logoUrl?: string | null;
  instagramHandle: string;
  instagramUrl: string;
  whatsappNumber?: string | null;
  contactEmail: string;
  contactPhone: string;
  studioAddress: string;
  isFeatured?: boolean;
}

export interface ProductColor {
  name: string;
  hex: string;
}

export interface ProductGallerySlide {
  id: string;
  type: 'photo' | 'plate' | 'detail';
  label: string;
  src?: string;
  cropClass?: string;
}

export interface Product {
  id: string;
  sku: string;
  brandId: string;
  brandSlug: string;
  seller_id: string;
  brandName: string;
  name: string;
  category: string;
  price: number;
  sizes: string[];
  colors: ProductColor[];
  stockCount: number;
  recentlyAdded: boolean;
  createdAt: string;
  image: string | null;
  gallery: ProductGallerySlide[];
  plateVariant: string;
  fabricOrigin: string;
  fabric: string;
  fit: string;
  care: string;
  description: string;
}

export interface BagItem {
  product: Product;
  size: string;
  color: string;
  quantity: number;
}

export type UserRole = 'customer' | 'seller' | 'admin';

export interface SellerProfile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  created_at: string;
}

export interface SellerBrand {
  id: string;
  seller_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string;
  city: string;
  instagram_url: string;
  whatsapp_number: string;
  contact_email: string;
  is_approved: boolean;
  is_featured: boolean;
  created_at: string;
}

export interface SellerProductRecord {
  id: string;
  brand_id: string;
  seller_id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  sizes: string[];
  colors: string[];
  stock_count: number;
  images: string[];
  is_published: boolean;
  created_at: string;
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'cancelled';

export interface SellerOrderRecord {
  id: string;
  order_code: string;
  product_id: string;
  product_name: string;
  product_price?: number;
  brand_id: string;
  seller_id: string;
  selected_size: string;
  selected_color: string;
  quantity: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  delivery_address: string;
  city: string;
  pincode: string;
  customer_note: string;
  status: OrderStatus;
  created_at: string;
}

export interface OrderRequestPayload {
  productId: string;
  selectedSize: string;
  selectedColor: string;
  quantity: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  city: string;
  pincode: string;
  customerNote: string;
}

export interface OrderConfirmation {
  order_id: string;
  order_code: string;
  status: OrderStatus;
  created_at: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  total_price: number;
  selected_size: string;
  selected_color: string;
  quantity: number;
  remaining_stock: number;
  brand_id: string;
  brand_name: string;
  brand_slug: string;
  brand_city: string;
  brand_whatsapp: string;
  brand_email: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  delivery_address: string;
  city: string;
  pincode: string;
  customer_note: string;
}

export type ReportStatus = 'open' | 'resolved';

export interface SubmitReportPayload {
  productId: string;
  reason: string;
  comment: string;
}

export interface ProductReportRecord {
  id: string;
  product_id: string;
  product_name: string;
  brand_id: string | null;
  brand_name: string;
  seller_id: string | null;
  reason: string;
  comment: string;
  status: ReportStatus;
  resolved_at: string | null;
  created_at: string;
}

export interface AdminProductRecord {
  id: string;
  brand_id: string;
  brand_name: string;
  brand_slug: string;
  brand_approved: boolean;
  seller_id: string;
  name: string;
  category: string;
  price: number;
  stock_count: number;
  images: string[];
  is_published: boolean;
  created_at: string;
}

export interface AdminOrderOverview {
  id: string;
  order_code: string;
  brand_name: string;
  product_name: string;
  product_price?: number;
  selected_size: string;
  quantity: number;
  city: string;
  status: OrderStatus;
  created_at: string;
}

