import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { deleteStorageObjectsByUrls } from '../utils/storageCleanup';
import {
  AdminOrderOverview,
  AdminProductRecord,
  OrderStatus,
  ProductReportRecord,
  ReportStatus,
  SellerBrand,
  SellerProfile,
} from '../types';

export async function verifyAdminAccess(): Promise<{
  isAdmin: boolean;
  profile: SellerProfile | null;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { isAdmin: false, profile: null };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.user) {
    return { isAdmin: false, profile: null };
  }

  const { data: profileRow, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, full_name, email, created_at')
    .eq('id', session.user.id)
    .maybeSingle();

  if (profileError || !profileRow) {
    return { isAdmin: false, profile: null };
  }

  const profile = profileRow as SellerProfile;
  return {
    isAdmin: profile.role === 'admin',
    profile,
  };
}

export async function fetchAdminBrands(): Promise<SellerBrand[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from('brands')
    .select(
      'id, seller_id, name, slug, logo_url, description, city, instagram_url, whatsapp_number, contact_email, is_approved, is_featured, created_at'
    )
    .order('is_approved', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load registered brands.');
  }

  return (data ?? []) as SellerBrand[];
}

export async function setBrandApproval(
  brandId: string,
  isApproved: boolean
): Promise<SellerBrand> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase configuration is required for admin actions.');
  }

  const updates: { is_approved: boolean; is_featured?: boolean } = {
    is_approved: isApproved,
  };
  if (!isApproved) {
    updates.is_featured = false;
  }

  const { data, error } = await supabase
    .from('brands')
    .update(updates)
    .eq('id', brandId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to update brand approval status.');
  }

  return data as SellerBrand;
}

export async function toggleBrandFeatured(
  brandId: string,
  isFeatured: boolean
): Promise<SellerBrand> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase configuration is required for admin actions.');
  }

  const { data, error } = await supabase
    .from('brands')
    .update({ is_featured: isFeatured })
    .eq('id', brandId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to update featured status.');
  }

  return data as SellerBrand;
}

export async function fetchAdminProducts(): Promise<AdminProductRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      `
      id, brand_id, seller_id, name, category, price, stock_count, images, is_published, created_at,
      brands(name, slug, is_approved)
    `
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load platform products.');
  }

  return (
    data as unknown as Array<{
      id: string;
      brand_id: string;
      seller_id: string;
      name: string;
      category: string;
      price: number | string;
      stock_count: number;
      images: string[] | null;
      is_published: boolean;
      created_at: string;
      brands?:
        | { name?: string; slug?: string; is_approved?: boolean }
        | { name?: string; slug?: string; is_approved?: boolean }[]
        | null;
    }>
  ).map((row) => {
    const joinedBrand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
    return {
      id: row.id,
      brand_id: row.brand_id,
      brand_name: joinedBrand?.name ?? 'Unknown Label',
      brand_slug: joinedBrand?.slug ?? row.brand_id,
      brand_approved: Boolean(joinedBrand?.is_approved),
      seller_id: row.seller_id,
      name: row.name,
      category: row.category,
      price: Number(row.price),
      stock_count: Number(row.stock_count ?? 0),
      images: row.images ?? [],
      is_published: Boolean(row.is_published),
      created_at: row.created_at,
    };
  });
}

export async function setAdminProductPublished(
  productId: string,
  isPublished: boolean
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase configuration is required for admin actions.');
  }

  const { error } = await supabase
    .from('products')
    .update({ is_published: isPublished })
    .eq('id', productId);

  if (error) {
    throw new Error(error.message || 'Unable to update listing visibility.');
  }
}

export async function removeAdminProduct(productId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase configuration is required for admin actions.');
  }

  const { data: existingRow } = await supabase
    .from('products')
    .select('images')
    .eq('id', productId)
    .maybeSingle();

  const existingImages = (existingRow?.images as string[] | undefined) ?? [];

  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId);

  if (error) {
    if (error.message?.toLowerCase().includes('violates foreign key')) {
      throw new Error(
        'This listing has existing customer orders and cannot be hard-deleted. Use Unpublish instead to hide it from customers.'
      );
    }
    throw new Error(error.message || 'Unable to remove listing.');
  }

  if (existingImages.length > 0) {
    await deleteStorageObjectsByUrls('product-images', existingImages);
  }
}

export async function fetchAdminOrders(): Promise<AdminOrderOverview[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      id, order_code, selected_size, quantity, city, status, created_at,
      brands(name),
      products(name, price)
    `
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load platform orders.');
  }

  return (
    data as unknown as Array<{
      id: string;
      order_code: string;
      selected_size: string;
      quantity: number;
      city: string;
      status: OrderStatus;
      created_at: string;
      brands?: { name?: string } | { name?: string }[] | null;
      products?:
        | { name?: string; price?: number | string }
        | { name?: string; price?: number | string }[]
        | null;
    }>
  ).map((row) => {
    const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
    const prod = Array.isArray(row.products) ? row.products[0] : row.products;
    return {
      id: row.id,
      order_code: row.order_code,
      brand_name: brand?.name ?? 'Studio Label',
      product_name: prod?.name ?? 'Studio Garment',
      product_price:
        prod?.price !== undefined ? Number(prod.price) : undefined,
      selected_size: row.selected_size,
      quantity: Number(row.quantity ?? 1),
      city: row.city,
      status: row.status,
      created_at: row.created_at,
    };
  });
}

export async function fetchAdminReports(): Promise<ProductReportRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from('reports')
    .select(
      `
      id, product_id, brand_id, seller_id, reason, comment, status, resolved_at, created_at,
      products(name),
      brands(name)
    `
    )
    .order('status', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load reports & complaints.');
  }

  return (
    data as unknown as Array<{
      id: string;
      product_id: string;
      brand_id: string | null;
      seller_id: string | null;
      reason: string;
      comment: string | null;
      status: ReportStatus;
      resolved_at: string | null;
      created_at: string;
      products?: { name?: string } | { name?: string }[] | null;
      brands?: { name?: string } | { name?: string }[] | null;
    }>
  ).map((row) => {
    const prod = Array.isArray(row.products) ? row.products[0] : row.products;
    const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
    return {
      id: row.id,
      product_id: row.product_id,
      product_name: prod?.name ?? 'Removed Listing',
      brand_id: row.brand_id,
      brand_name: brand?.name ?? 'Independent Label',
      seller_id: row.seller_id,
      reason: row.reason,
      comment: row.comment ?? '',
      status: row.status,
      resolved_at: row.resolved_at,
      created_at: row.created_at,
    };
  });
}

export async function markReportResolved(
  reportId: string,
  adminUserId: string,
  status: ReportStatus
): Promise<ProductReportRecord> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase configuration is required for admin actions.');
  }

  const updates =
    status === 'resolved'
      ? {
          status: 'resolved',
          resolved_at: new Date().toISOString(),
          resolved_by: adminUserId,
        }
      : {
          status: 'open',
          resolved_at: null,
          resolved_by: null,
        };

  const { data, error } = await supabase
    .from('reports')
    .update(updates)
    .eq('id', reportId)
    .select(
      `
      id, product_id, brand_id, seller_id, reason, comment, status, resolved_at, created_at,
      products(name),
      brands(name)
    `
    )
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to update report status.');
  }

  const row = data as unknown as {
    id: string;
    product_id: string;
    brand_id: string | null;
    seller_id: string | null;
    reason: string;
    comment: string | null;
    status: ReportStatus;
    resolved_at: string | null;
    created_at: string;
    products?: { name?: string } | { name?: string }[] | null;
    brands?: { name?: string } | { name?: string }[] | null;
  };
  const prod = Array.isArray(row.products) ? row.products[0] : row.products;
  const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;

  return {
    id: row.id,
    product_id: row.product_id,
    product_name: prod?.name ?? 'Removed Listing',
    brand_id: row.brand_id,
    brand_name: brand?.name ?? 'Independent Label',
    seller_id: row.seller_id,
    reason: row.reason,
    comment: row.comment ?? '',
    status: row.status,
    resolved_at: row.resolved_at,
    created_at: row.created_at,
  };
}
