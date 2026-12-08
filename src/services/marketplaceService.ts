import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  Brand,
  OrderConfirmation,
  OrderRequestPayload,
  Product,
  ProductColor,
  ProductGallerySlide,
  SubmitReportPayload,
} from '../types';
import {
  addPreviewReport,
  createPreviewOrderRequest,
  getPreviewCatalogBrands,
  getPreviewCatalogProducts,
} from './previewStore';
import {
  normalizeIndianPhone,
  validateIndianPincode,
} from '../utils/validation';

interface DbBrandRow {
  id: string;
  seller_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string | null;
  city: string | null;
  instagram_url: string | null;
  whatsapp_number: string | null;
  contact_email: string | null;
  is_approved: boolean;
  is_featured: boolean;
  created_at: string;
}

interface DbProductRow {
  id: string;
  brand_id: string;
  seller_id: string;
  name: string;
  description: string | null;
  price: number | string;
  category: string;
  sizes: string[] | null;
  colors: string[] | null;
  stock_count: number;
  images: string[] | null;
  is_published: boolean;
  created_at: string;
  brands?: DbBrandRow | DbBrandRow[] | null;
}

const COLOR_HEX_MAP: Record<string, string> = {
  ivory: '#EDE8DC',
  chalk: '#EFECE3',
  oat: '#E4DDD0',
  ecru: '#E5DEC9',
  indigo: '#1E3A5F',
  sage: '#8F9673',
  charcoal: '#2F3337',
  black: '#1F1E1D',
  obsidian: '#1F1E1D',
  espresso: '#4A3327',
  tan: '#8E6242',
  sand: '#D8CEBC',
  stone: '#BFB7A8',
  madder: '#7A4236',
  slate: '#484947',
};

function resolveColorHex(label: string): string {
  const lower = label.toLowerCase();
  for (const [key, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (lower.includes(key)) return hex;
  }
  return '#C9C4B8';
}

function normalizeUrl(url: string | null | undefined): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function extractInstagramHandle(url: string | null | undefined, fallbackName: string): string {
  const safe = normalizeUrl(url);
  if (safe) {
    try {
      const path = new URL(safe).pathname.replace(/\//g, '').trim();
      if (path) return `@${path}`;
    } catch {
      // ignore
    }
  }
  return `@${fallbackName.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
}

function computeMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'IN';
}

function mapDbBrand(row: DbBrandRow): Brand {
  const safeInstaUrl = normalizeUrl(row.instagram_url);
  const city = row.city?.trim() || 'India';
  return {
    id: row.id,
    slug: row.slug,
    seller_id: row.seller_id,
    name: row.name,
    origin: city,
    founded: new Date(row.created_at).getFullYear().toString(),
    tagline: row.description?.slice(0, 96) || `Independent studio from ${city}.`,
    craftFocus: `${city} · Small-Batch Indian Atelier`,
    story: row.description || `Independent fashion label based in ${city}.`,
    monogram: computeMonogram(row.name),
    logoUrl: normalizeUrl(row.logo_url) || null,
    instagramHandle: extractInstagramHandle(row.instagram_url, row.name),
    instagramUrl: safeInstaUrl || '#',
    whatsappNumber: row.whatsapp_number ?? null,
    contactEmail: row.contact_email || 'studio@zopzo.in',
    contactPhone: row.whatsapp_number || 'Direct studio enquiry',
    studioAddress: city,
    isFeatured: Boolean(row.is_featured),
  };
}

function mapDbProduct(row: DbProductRow): Product {
  const joinedBrand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
  const brandName = joinedBrand?.name ?? 'Independent Label';
  const brandSlug = joinedBrand?.slug ?? row.brand_id;
  const images = (row.images ?? []).filter(Boolean);
  const primaryImage = images[0] ?? null;

  const gallery: ProductGallerySlide[] =
    images.length > 0
      ? [
          ...images.map((src, idx) => ({
            id: `${row.id}-img-${idx}`,
            type: 'photo' as const,
            label: idx === 0 ? 'Studio View' : `Detail View ${idx + 1}`,
            src,
            cropClass: 'object-cover object-center',
          })),
          {
            id: `${row.id}-spec`,
            type: 'detail' as const,
            label: 'Textile & Dye Spec',
          },
        ]
      : [
          {
            id: `${row.id}-plate`,
            type: 'plate' as const,
            label: 'Atelier Pattern Plate',
          },
          {
            id: `${row.id}-spec`,
            type: 'detail' as const,
            label: 'Textile & Dye Spec',
          },
        ];

  const colors: ProductColor[] = (row.colors && row.colors.length > 0
    ? row.colors
    : ['Natural']
  ).map((colorStr) => ({
    name: colorStr,
    hex: resolveColorHex(colorStr),
  }));

  return {
    id: row.id,
    sku: row.id.slice(0, 8).toUpperCase(),
    brandId: row.brand_id,
    brandSlug,
    seller_id: row.seller_id,
    brandName,
    name: row.name,
    category: row.category,
    price: Number(row.price),
    sizes: row.sizes && row.sizes.length > 0 ? row.sizes : ['One Size'],
    colors,
    stockCount: Number(row.stock_count ?? 0),
    recentlyAdded: true,
    createdAt: row.created_at,
    image: primaryImage,
    gallery,
    plateVariant: 'kurta',
    fabricOrigin: joinedBrand?.city
      ? `Crafted in small batches in ${joinedBrand.city}.`
      : 'Small-batch Indian craft.',
    fabric: 'Handwoven natural textiles',
    fit: 'True to independent studio sizing.',
    care: 'Gentle cold handwash or dry clean recommended.',
    description: row.description || 'Small-batch handcrafted garment.',
  };
}

export interface CrossBrandResult {
  similarOtherBrands: Product[];
  moreFromBrand: Product[];
  otherBrands: Brand[];
}

export async function fetchApprovedBrands(): Promise<Brand[]> {
  if (!isSupabaseConfigured || !supabase) {
    return getPreviewCatalogBrands();
  }

  const { data, error } = await supabase
    .from('brands')
    .select(
      'id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at'
    )
    .eq('is_approved', true)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load approved brands.');
  }

  return (data as DbBrandRow[]).map(mapDbBrand);
}

export async function fetchPublishedProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured || !supabase) {
    return getPreviewCatalogProducts();
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      `
      id, brand_id, seller_id, name, description, price, category, sizes, colors, stock_count, images, is_published, created_at,
      brands!inner(id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at)
    `
    )
    .eq('is_published', true)
    .eq('brands.is_approved', true)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load marketplace products.');
  }

  return (data as unknown as DbProductRow[]).map(mapDbProduct);
}

export async function fetchBrandStorefront(
  brandSlugOrId: string
): Promise<{ brand: Brand | null; products: Product[] }> {
  if (!isSupabaseConfigured || !supabase) {
    const brands = getPreviewCatalogBrands();
    const products = getPreviewCatalogProducts();
    const brand =
      brands.find((b) => b.slug === brandSlugOrId || b.id === brandSlugOrId) ??
      null;
    const brandProducts = brand
      ? products.filter((p) => p.brandId === brand.id)
      : [];
    return { brand, products: brandProducts };
  }

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      brandSlugOrId
    );

  const brandQuery = supabase
    .from('brands')
    .select(
      'id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at'
    )
    .eq('is_approved', true);

  const { data: brandRow, error: brandErr } = await (
    isUuid
      ? brandQuery.eq('id', brandSlugOrId)
      : brandQuery.eq('slug', brandSlugOrId)
  ).maybeSingle();

  if (brandErr) {
    throw new Error(brandErr.message || 'Unable to load brand storefront.');
  }

  if (!brandRow) {
    return { brand: null, products: [] };
  }

  const mappedBrand = mapDbBrand(brandRow as DbBrandRow);

  const { data: productRows, error: prodErr } = await supabase
    .from('products')
    .select(
      `
      id, brand_id, seller_id, name, description, price, category, sizes, colors, stock_count, images, is_published, created_at,
      brands!inner(id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at)
    `
    )
    .eq('brand_id', mappedBrand.id)
    .eq('is_published', true)
    .order('created_at', { ascending: false });

  if (prodErr) {
    throw new Error(prodErr.message || 'Unable to load brand collection.');
  }

  return {
    brand: mappedBrand,
    products: (productRows as unknown as DbProductRow[]).map(mapDbProduct),
  };
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  if (!isSupabaseConfigured || !supabase) {
    const products = getPreviewCatalogProducts();
    return products.find((p) => p.id === productId) ?? null;
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      `
      id, brand_id, seller_id, name, description, price, category, sizes, colors, stock_count, images, is_published, created_at,
      brands!inner(id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at)
    `
    )
    .eq('id', productId)
    .eq('is_published', true)
    .eq('brands.is_approved', true)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Unable to load product details.');
  }

  return data ? mapDbProduct(data as unknown as DbProductRow) : null;
}

export async function fetchCrossBrandDiscovery(
  currentProduct: Product
): Promise<CrossBrandResult> {
  const minPrice = Math.floor(currentProduct.price * 0.65);
  const maxPrice = Math.ceil(currentProduct.price * 1.35);

  if (!isSupabaseConfigured || !supabase) {
    const products = getPreviewCatalogProducts();
    const brands = getPreviewCatalogBrands();

    const similarOtherBrands = products
      .filter(
        (p) =>
          p.category === currentProduct.category &&
          p.brandId !== currentProduct.brandId &&
          p.seller_id !== currentProduct.seller_id &&
          p.price >= minPrice &&
          p.price <= maxPrice
      )
      .slice(0, 4);

    const moreFromBrand = products
      .filter(
        (p) => p.brandId === currentProduct.brandId && p.id !== currentProduct.id
      )
      .slice(0, 4);

    const otherBrands = brands
      .filter((b) => b.id !== currentProduct.brandId)
      .slice(0, 4);

    return { similarOtherBrands, moreFromBrand, otherBrands };
  }

  const [similarRes, moreRes, brandsRes] = await Promise.all([
    supabase
      .from('products')
      .select(
        `
        id, brand_id, seller_id, name, description, price, category, sizes, colors, stock_count, images, is_published, created_at,
        brands!inner(id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at)
      `
      )
      .eq('is_published', true)
      .eq('brands.is_approved', true)
      .eq('category', currentProduct.category)
      .neq('brand_id', currentProduct.brandId)
      .gte('price', minPrice)
      .lte('price', maxPrice)
      .order('created_at', { ascending: false })
      .limit(4),
    supabase
      .from('products')
      .select(
        `
        id, brand_id, seller_id, name, description, price, category, sizes, colors, stock_count, images, is_published, created_at,
        brands!inner(id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at)
      `
      )
      .eq('is_published', true)
      .eq('brands.is_approved', true)
      .eq('brand_id', currentProduct.brandId)
      .neq('id', currentProduct.id)
      .order('created_at', { ascending: false })
      .limit(4),
    supabase
      .from('brands')
      .select(
        'id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at'
      )
      .eq('is_approved', true)
      .neq('id', currentProduct.brandId)
      .order('is_featured', { ascending: false })
      .limit(4),
  ]);

  if (similarRes.error) {
    throw new Error(similarRes.error.message);
  }
  if (moreRes.error) {
    throw new Error(moreRes.error.message);
  }
  if (brandsRes.error) {
    throw new Error(brandsRes.error.message);
  }

  return {
    similarOtherBrands: (similarRes.data as unknown as DbProductRow[]).map(mapDbProduct),
    moreFromBrand: (moreRes.data as unknown as DbProductRow[]).map(mapDbProduct),
    otherBrands: (brandsRes.data as DbBrandRow[]).map(mapDbBrand),
  };
}

export async function submitOrderRequest(
  payload: OrderRequestPayload
): Promise<OrderConfirmation> {
  if (!payload.customerName || payload.customerName.trim().length < 2) {
    throw new Error('Please enter your full name.');
  }

  const phoneCheck = normalizeIndianPhone(payload.customerPhone);
  if (!phoneCheck.valid) {
    throw new Error(
      phoneCheck.error ?? 'Enter a valid 10-digit Indian mobile number.'
    );
  }

  const trimmedEmail = payload.customerEmail.trim();
  if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    throw new Error('Enter a valid email address or leave email blank.');
  }

  if (!payload.deliveryAddress || payload.deliveryAddress.trim().length < 8) {
    throw new Error('Please enter your complete delivery address.');
  }

  if (!payload.city || payload.city.trim().length < 2) {
    throw new Error('Please enter your delivery city.');
  }

  const pinCheck = validateIndianPincode(payload.pincode);
  if (!pinCheck.valid) {
    throw new Error(pinCheck.error ?? 'Enter a valid 6-digit Indian pincode.');
  }

  if (!Number.isInteger(payload.quantity) || payload.quantity < 1) {
    throw new Error('Quantity must be at least 1.');
  }

  if (!isSupabaseConfigured || !supabase) {
    return createPreviewOrderRequest(
      {
        ...payload,
        customerName: payload.customerName.trim(),
        customerEmail: trimmedEmail,
        deliveryAddress: payload.deliveryAddress.trim(),
        city: payload.city.trim(),
        pincode: pinCheck.pincode,
        customerNote: payload.customerNote.trim(),
      },
      phoneCheck.formatted,
      pinCheck.pincode
    );
  }

  const { data, error } = await supabase.rpc('create_order_request', {
    p_product_id: payload.productId,
    p_selected_size: payload.selectedSize,
    p_selected_color: payload.selectedColor,
    p_quantity: payload.quantity,
    p_customer_name: payload.customerName.trim(),
    p_customer_phone: phoneCheck.digits,
    p_customer_email: trimmedEmail,
    p_delivery_address: payload.deliveryAddress.trim(),
    p_city: payload.city.trim(),
    p_pincode: pinCheck.pincode,
    p_customer_note: payload.customerNote.trim(),
  });

  if (error) {
    throw new Error(
      error.message || 'Unable to submit order request. Please try again.'
    );
  }

  const result = data as Record<string, unknown> | null;
  if (!result) {
    throw new Error('Order submission did not return confirmation details.');
  }

  return {
    order_id: String(result.order_id ?? ''),
    order_code: String(result.order_code ?? ''),
    status: (result.status as OrderConfirmation['status']) ?? 'pending',
    created_at: String(result.created_at ?? new Date().toISOString()),
    product_id: String(result.product_id ?? payload.productId),
    product_name: String(result.product_name ?? ''),
    unit_price: Number(result.unit_price ?? 0),
    total_price: Number(result.total_price ?? 0),
    selected_size: String(result.selected_size ?? payload.selectedSize),
    selected_color: String(result.selected_color ?? payload.selectedColor),
    quantity: Number(result.quantity ?? payload.quantity),
    remaining_stock: Number(result.remaining_stock ?? 0),
    brand_id: String(result.brand_id ?? ''),
    brand_name: String(result.brand_name ?? ''),
    brand_slug: String(result.brand_slug ?? ''),
    brand_city: String(result.brand_city ?? 'India'),
    brand_whatsapp: String(result.brand_whatsapp ?? ''),
    brand_email: String(result.brand_email ?? ''),
    customer_name: String(result.customer_name ?? payload.customerName),
    customer_phone: String(result.customer_phone ?? phoneCheck.formatted),
    customer_email: String(result.customer_email ?? trimmedEmail),
    delivery_address: String(result.delivery_address ?? payload.deliveryAddress),
    city: String(result.city ?? payload.city),
    pincode: String(result.pincode ?? pinCheck.pincode),
    customer_note: String(result.customer_note ?? payload.customerNote),
  };
}

export async function submitListingReport(
  payload: SubmitReportPayload
): Promise<void> {
  const cleanReason = payload.reason.trim();
  const cleanComment = payload.comment.trim();

  if (!payload.productId) {
    throw new Error('Product reference is required.');
  }
  if (cleanReason.length < 3) {
    throw new Error('Please select a reason for reporting this listing.');
  }

  if (!isSupabaseConfigured || !supabase) {
    addPreviewReport(payload.productId, cleanReason, cleanComment);
    return;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const { error } = await supabase.from('reports').insert({
    product_id: payload.productId,
    reporter_user_id: session?.user?.id ?? null,
    reason: cleanReason,
    comment: cleanComment || null,
    status: 'open',
  });

  if (error) {
    throw new Error(
      error.message || 'Unable to submit report right now. Please try again.'
    );
  }
}


